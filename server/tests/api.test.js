process.env.NODE_ENV = 'test';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const ReliefResource = require('../src/models/ReliefResource');
const Incident = require('../src/models/Incident');
const { seedDatabase } = require('../src/seed');
const { setupTestMongo } = require('./helpers/mongoHarness');

describe('ReliefGrid API Integration Tests', () => {
  let app;
  let mongo;
  let coordinatorToken;

  before(async () => {
    mongo = await setupTestMongo();
    app = createApp();
  });

  after(async () => {
    await mongo.teardown();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      ReliefResource.deleteMany({}),
      Incident.deleteMany({}),
    ]);

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Test Coordinator',
      email: 'coord@test.org',
      password: 'Password123!',
      organization: 'Test EOC',
    });

    assert.equal(registerRes.status, 201);
    coordinatorToken = registerRes.body.token;
  });

  it('reports healthy database connection on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('registers, prevents duplicate email, and logs in coordinator', async () => {
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'coord@test.org',
      password: 'Password123!',
    });
    assert.equal(dupRes.status, 409);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'coord@test.org',
      password: 'Password123!',
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);
    assert.equal(loginRes.body.user.email, 'coord@test.org');
    assert.equal(loginRes.body.user.password, undefined);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.name, 'Test Coordinator');
  });

  it('accepts valid public SOS incident report and rejects invalid payloads', async () => {
    const badRes = await request(app).post('/api/incidents').send({
      title: 'Hi',
      description: 'Short',
      disasterType: 'InvalidType',
    });
    assert.equal(badRes.status, 400);

    const createRes = await request(app)
      .post('/api/incidents')
      .send({
        title: 'River Levee Breach Near Ward 2',
        description: 'Water spilling into residential streets. Boats needed urgently.',
        disasterType: 'Flood',
        severity: 'Critical',
        location: {
          zone: 'North Sector',
          address: '12 Levee Road, Ward 2',
          coordinates: { lat: 19.1, lng: 72.88 },
        },
        affectedCount: 35,
        reporter: {
          name: 'Local Scout',
          contact: '+91-99999-00001',
        },
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.status, 'Reported');
    assert.equal(createRes.body.data.timeline.length, 1);
  });

  it('requires authentication for protected triage and resource mutations', async () => {
    const resourceRes = await request(app).post('/api/resources').send({
      name: 'Unauthorized Shelter',
      category: 'Shelter',
      zone: 'North Sector',
      address: '1 Main St',
      capacityTotal: 50,
    });
    assert.equal(resourceRes.status, 401);
  });

  it('enforces valid state machine transitions and atomic dispatch/release capacity', async () => {
    const hubRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({
        name: 'North Relief Shelter',
        category: 'Shelter',
        zone: 'North Sector',
        address: '50 Oak Ave',
        unit: 'beds',
        capacityTotal: 40,
      });
    assert.equal(hubRes.status, 201);
    const hubId = hubRes.body.data._id;

    const incRes = await request(app)
      .post('/api/incidents')
      .send({
        title: 'Apartment Fire Evacuation',
        description: 'Smoke damage forced 30 residents out needing overnight shelter.',
        disasterType: 'Fire',
        severity: 'High',
        location: { zone: 'North Sector', address: '88 Pine Street' },
        affectedCount: 30,
        reporter: { name: 'Fire Warden', contact: '101' },
      });
    assert.equal(incRes.status, 201);
    const incidentId = incRes.body.data._id;

    // Over-capacity dispatch must fail with 409 without mutating hub capacity
    const overDispatch = await request(app)
      .post(`/api/incidents/${incidentId}/dispatch`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ resourceId: hubId, quantity: 45 });
    assert.equal(overDispatch.status, 409);

    // Valid dispatch of 32 out of 40 beds => 80% utilization => 'Limited'
    const dispatchRes = await request(app)
      .post(`/api/incidents/${incidentId}/dispatch`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ resourceId: hubId, quantity: 32, note: 'Assigned ground floor hall' });
    assert.equal(dispatchRes.status, 200);
    assert.equal(dispatchRes.body.data.incident.status, 'Dispatched');
    assert.equal(dispatchRes.body.data.resource.capacityUsed, 32);
    assert.equal(dispatchRes.body.data.resource.status, 'Limited');
    const allocationId = dispatchRes.body.data.incident.allocations[0]._id;

    // Cannot delete hub while active unreleased allocation exists
    const deleteBlocked = await request(app)
      .delete(`/api/resources/${hubId}`)
      .set('Authorization', `Bearer ${coordinatorToken}`);
    assert.equal(deleteBlocked.status, 409);

    // Same-status transition is rejected
    const badTransition = await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ status: 'Dispatched' });
    assert.equal(badTransition.status, 400);

    // Release allocation explicitly and verify capacity restores cleanly
    const releaseRes = await request(app)
      .post(`/api/incidents/${incidentId}/allocations/${allocationId}/release`)
      .set('Authorization', `Bearer ${coordinatorToken}`);
    assert.equal(releaseRes.status, 200);
    assert.equal(releaseRes.body.data.resource.capacityUsed, 0);
    assert.equal(releaseRes.body.data.resource.status, 'Available');

    // Resolve incident
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ status: 'Resolved', note: 'Residents returned home safely.' });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.status, 'Resolved');
    assert.ok(resolveRes.body.data.resolvedAt);
  });

  it('prevents race-condition over-allocation on concurrent dispatches', async () => {
    const hubRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({
        name: 'Rescue Boat Unit',
        category: 'Rescue Team',
        zone: 'Coastal Belt',
        address: 'Dock 3',
        unit: 'boats',
        capacityTotal: 5,
      });
    const hubId = hubRes.body.data._id;

    const incRes = await request(app)
      .post('/api/incidents')
      .send({
        title: 'Harbor Surge Rescue Call',
        description: 'Two fishing trawlers stranded near breakwater.',
        disasterType: 'Cyclone',
        severity: 'Critical',
        location: { zone: 'Coastal Belt', address: 'Breakwater Gate' },
        affectedCount: 12,
        reporter: { name: 'Harbor Master', contact: '+91-90000-11111' },
      });
    const incidentId = incRes.body.data._id;

    // Attempt two simultaneous dispatches of 4 boats each against total capacity 5
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/incidents/${incidentId}/dispatch`)
        .set('Authorization', `Bearer ${coordinatorToken}`)
        .send({ resourceId: hubId, quantity: 4 }),
      request(app)
        .post(`/api/incidents/${incidentId}/dispatch`)
        .set('Authorization', `Bearer ${coordinatorToken}`)
        .send({ resourceId: hubId, quantity: 4 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const freshHub = await ReliefResource.findById(hubId);
    assert.equal(freshHub.capacityUsed, 4);
  });

  it('supports search with special regex characters and returns accurate stats', async () => {
    await request(app)
      .post('/api/incidents')
      .send({
        title: 'Power Outage [Sector-A] (Clinic)',
        description: 'Backup battery running low at community health post.',
        disasterType: 'Infrastructure',
        severity: 'Medium',
        location: { zone: 'East Ward', address: 'Block [A] Lane' },
        affectedCount: 14,
        reporter: { name: 'Clinic Nurse', contact: '108' },
      });

    const searchRes = await request(app).get('/api/incidents').query({ search: '[Sector-A]' });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);

    const statsRes = await request(app).get('/api/incidents/stats');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.incidents.totalIncidents, 1);
    assert.equal(statsRes.body.data.incidents.activeIncidents, 1);
    assert.equal(statsRes.body.data.incidents.totalAffectedActive, 14);
  });

  it('handles offline hubs, capacity shrink guards, auto-release on resolve, and severity sort', async () => {
    const hubRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({
        name: 'East Medical Post',
        category: 'Medical',
        zone: 'East Ward',
        address: '10 Hospital Rd',
        unit: 'kits',
        capacityTotal: 20,
      });
    const hubId = hubRes.body.data._id;

    // Create incidents with varied severities
    await request(app).post('/api/incidents').send({
      title: 'Low Priority Streetlight Outage',
      description: 'Streetlight circuit tripped along lane 5.',
      disasterType: 'Infrastructure',
      severity: 'Low',
      location: { zone: 'East Ward', address: 'Lane 5' },
      affectedCount: 5,
      reporter: { name: 'Resident', contact: '100' },
    });

    const criticalRes = await request(app).post('/api/incidents').send({
      title: 'Critical Clinic Trauma Overflow',
      description: 'Urgent medical kits needed at East Ward outpatient clinic.',
      disasterType: 'Medical',
      severity: 'Critical',
      location: { zone: 'East Ward', address: '12 Clinic Ave' },
      affectedCount: 25,
      reporter: { name: 'Clinic Lead', contact: '108' },
    });
    const criticalId = criticalRes.body.data._id;

    // Dispatch 10 kits
    const dispatchRes = await request(app)
      .post(`/api/incidents/${criticalId}/dispatch`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ resourceId: hubId, quantity: 10 });
    assert.equal(dispatchRes.status, 200);

    // Shrinking total capacity below currently used 10 must fail with 400
    const shrinkRes = await request(app)
      .patch(`/api/resources/${hubId}`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ capacityTotal: 5 });
    assert.equal(shrinkRes.status, 400);

    // Taking hub Offline blocks new dispatches with 409
    const offlineRes = await request(app)
      .patch(`/api/resources/${hubId}`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ offline: true });
    assert.equal(offlineRes.status, 200);
    assert.equal(offlineRes.body.data.status, 'Offline');

    const blockedDispatch = await request(app)
      .post(`/api/incidents/${criticalId}/dispatch`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ resourceId: hubId, quantity: 2 });
    assert.equal(blockedDispatch.status, 409);

    // Bring hub back Online and resolve incident with releaseResources=true
    await request(app)
      .patch(`/api/resources/${hubId}`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ offline: false });

    const resolveRes = await request(app)
      .patch(`/api/incidents/${criticalId}/status`)
      .set('Authorization', `Bearer ${coordinatorToken}`)
      .send({ status: 'Resolved', releaseResources: true });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.allocations[0].released, true);

    const restoredHub = await ReliefResource.findById(hubId);
    assert.equal(restoredHub.capacityUsed, 0);
    assert.equal(restoredHub.status, 'Available');

    // Verify sort=severity orders Critical before Low
    const sortedRes = await request(app).get('/api/incidents').query({ sort: 'severity' });
    assert.equal(sortedRes.status, 200);
    assert.equal(sortedRes.body.data[0].severity, 'Critical');
    assert.equal(sortedRes.body.data[1].severity, 'Low');
  });

  it('seeds realistic dataset and supports demo coordinator login', async () => {
    const summary = await seedDatabase({ reset: true });
    assert.equal(summary.resourcesCount, 6);
    assert.equal(summary.incidentsCount, 6);

    const demoLogin = await request(app).post('/api/auth/login').send({
      email: 'coordinator@reliefgrid.org',
      password: 'Relief@2026',
    });
    assert.equal(demoLogin.status, 200);
    assert.equal(demoLogin.body.user.email, 'coordinator@reliefgrid.org');
  });
});
