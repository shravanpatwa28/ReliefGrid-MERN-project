const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');
const ReliefResource = require('./models/ReliefResource');
const Incident = require('./models/Incident');

async function seedDatabase({ reset = true } = {}) {
  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      ReliefResource.deleteMany({}),
      Incident.deleteMany({}),
    ]);
  }

  const coordinator = await User.create({
    name: 'Aarav Mehta',
    email: 'coordinator@reliefgrid.org',
    password: 'Relief@2026',
    role: 'coordinator',
    organization: 'Central Emergency Operations Center',
  });

  const resources = await ReliefResource.create([
    {
      name: 'Riverside Civic Shelter Hall',
      category: 'Shelter',
      zone: 'North Sector',
      address: '42 Riverfront Avenue, North Sector',
      unit: 'beds',
      capacityTotal: 150,
      capacityUsed: 45,
      contactPhone: '+91-98001-11220',
      notes: 'Backup diesel generator and clean drinking water station active.',
      createdBy: coordinator._id,
    },
    {
      name: 'Metro Trauma & Field Medical Unit',
      category: 'Medical',
      zone: 'East Ward',
      address: '18 Station Road, East Ward',
      unit: 'medical kits',
      capacityTotal: 80,
      capacityUsed: 20,
      contactPhone: '+91-98001-22334',
      notes: 'Equipped with triage tents, oxygen cylinders, and trauma packs.',
      createdBy: coordinator._id,
    },
    {
      name: 'Harbor Logistics Ration Depot',
      category: 'Food & Water',
      zone: 'Coastal Belt',
      address: '7 Pier Warehouse Lane, Coastal Belt',
      unit: 'ration packs',
      capacityTotal: 400,
      capacityUsed: 320,
      contactPhone: '+91-98001-33445',
      notes: 'High demand due to coastal evacuation; restock scheduled.',
      createdBy: coordinator._id,
    },
    {
      name: 'SwiftWater Boat Rescue Bravo',
      category: 'Rescue Team',
      zone: 'North Sector',
      address: '109 Canal Dockyard, North Sector',
      unit: 'boats',
      capacityTotal: 10,
      capacityUsed: 4,
      contactPhone: '+91-98001-44556',
      notes: 'Inflatable flood rescue rafts with trained swift-water crew.',
      createdBy: coordinator._id,
    },
    {
      name: 'Hillcrest Solar Microgrid & Comms Van',
      category: 'Power & Comms',
      zone: 'Hilltop Zone',
      address: '5 Ridge Outlook Road, Hilltop Zone',
      unit: 'relay kits',
      capacityTotal: 25,
      capacityUsed: 5,
      contactPhone: '+91-98001-55667',
      notes: 'Satellite uplink + portable battery banks for blackout wards.',
      createdBy: coordinator._id,
    },
    {
      name: 'South High School Temporary Camp',
      category: 'Shelter',
      zone: 'South District',
      address: '88 Academy Road, South District',
      unit: 'beds',
      capacityTotal: 120,
      capacityUsed: 0,
      contactPhone: '+91-98001-66778',
      notes: 'Newly cleared gymnasium ready for immediate overflow intake.',
      createdBy: coordinator._id,
    },
  ]);

  const shelterHub = resources[0];
  const rescueHub = resources[3];
  const rationHub = resources[2];

  const incidents = await Incident.create([
    {
      title: 'Flash Flooding Along Low-Lying Riverbank Lanes',
      description:
        'Rapid water rise of ~1.4 meters trapped families on ground floors near Old Mill Crossing. Immediate boat evacuation and shelter beds required.',
      disasterType: 'Flood',
      severity: 'Critical',
      status: 'Dispatched',
      location: {
        zone: 'North Sector',
        address: 'Old Mill Crossing, Ward 4, North Sector',
        coordinates: { lat: 19.124, lng: 72.889 },
      },
      affectedCount: 45,
      reporter: {
        name: 'Priya Nair',
        contact: '+91-98765-10001',
      },
      allocations: [
        {
          resource: shelterHub._id,
          resourceName: shelterHub.name,
          category: shelterHub.category,
          unit: shelterHub.unit,
          quantity: 45,
          allocatedBy: coordinator._id,
        },
        {
          resource: rescueHub._id,
          resourceName: rescueHub.name,
          category: rescueHub.category,
          unit: rescueHub.unit,
          quantity: 4,
          allocatedBy: coordinator._id,
        },
      ],
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Priya Nair',
          actorName: 'Priya Nair',
        },
        {
          status: 'Verified',
          note: 'Confirmed water level surge with local ward volunteer.',
          actorName: coordinator.name,
          actorId: coordinator._id,
        },
        {
          status: 'Dispatched',
          note: 'Dispatched 4 boats and reserved 45 shelter beds at Riverside Civic Shelter Hall.',
          actorName: coordinator.name,
          actorId: coordinator._id,
        },
      ],
    },
    {
      title: 'Substation Transformer Fire & Feeder Outage',
      description:
        'Secondary transformer arc caused localized fire and knocked out power to three clinic blocks. Fire suppression team requested plus backup power.',
      disasterType: 'Fire',
      severity: 'Critical',
      status: 'Verified',
      location: {
        zone: 'East Ward',
        address: '14 Industrial Feeder Road, East Ward',
        coordinates: { lat: 19.082, lng: 72.921 },
      },
      affectedCount: 32,
      reporter: {
        name: 'Rohan Kulkarni',
        contact: '+91-98765-10002',
      },
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Rohan Kulkarni',
          actorName: 'Rohan Kulkarni',
        },
        {
          status: 'Verified',
          note: 'Perimeter cordoned off; medical kits and mobile generator pending dispatch.',
          actorName: coordinator.name,
          actorId: coordinator._id,
        },
      ],
    },
    {
      title: 'Coastal Wind Damage & Potable Water Shortage',
      description:
        'Strong cyclone gusts damaged rooftop water tanks across Fisherman Colony. Urgent drinking water and dry ration packs needed.',
      disasterType: 'Cyclone',
      severity: 'High',
      status: 'Dispatched',
      location: {
        zone: 'Coastal Belt',
        address: 'Block C, Fisherman Colony, Coastal Belt',
        coordinates: { lat: 19.015, lng: 72.815 },
      },
      affectedCount: 160,
      reporter: {
        name: 'Meera Deshmukh',
        contact: '+91-98765-10003',
      },
      allocations: [
        {
          resource: rationHub._id,
          resourceName: rationHub.name,
          category: rationHub.category,
          unit: rationHub.unit,
          quantity: 120,
          allocatedBy: coordinator._id,
        },
      ],
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Meera Deshmukh',
          actorName: 'Meera Deshmukh',
        },
        {
          status: 'Dispatched',
          note: 'Dispatched 120 ration packs from Harbor Logistics Ration Depot.',
          actorName: coordinator.name,
          actorId: coordinator._id,
        },
      ],
    },
    {
      title: 'Slope Debris Blocking Mountain Access Road',
      description:
        'Heavy rainfall triggered loose boulder slide obstructing single-lane clinic access road. Two stranded motorists reported minor injuries.',
      disasterType: 'Landslide',
      severity: 'High',
      status: 'Reported',
      location: {
        zone: 'Hilltop Zone',
        address: 'KM 6 Upper Ridge Pass, Hilltop Zone',
        coordinates: { lat: 19.188, lng: 72.952 },
      },
      affectedCount: 9,
      reporter: {
        name: 'Vikram Joshi',
        contact: '+91-98765-10004',
      },
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Vikram Joshi',
          actorName: 'Vikram Joshi',
        },
      ],
    },
    {
      title: 'Elderly Care Home Generator Fuel Depletion',
      description:
        'Grid outage lasting 9 hours left oxygen concentrators running on reserve battery. Needs portable relay kit and fuel support.',
      disasterType: 'Medical',
      severity: 'Medium',
      status: 'Reported',
      location: {
        zone: 'South District',
        address: '21 Elm Courtyard, South District',
        coordinates: { lat: 19.041, lng: 72.866 },
      },
      affectedCount: 18,
      reporter: {
        name: 'Dr. Kavita Rao',
        contact: '+91-98765-10005',
      },
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Dr. Kavita Rao',
          actorName: 'Dr. Kavita Rao',
        },
      ],
    },
    {
      title: 'Minor Waterlogging Cleared at Market Underpass',
      description:
        'Storm drain blockage caused temporary traffic stall; municipal pump cleared standing water and traffic has resumed safely.',
      disasterType: 'Infrastructure',
      severity: 'Low',
      status: 'Resolved',
      location: {
        zone: 'South District',
        address: 'Central Market Underpass, South District',
      },
      affectedCount: 12,
      reporter: {
        name: 'Sandeep Verma',
        contact: '+91-98765-10006',
      },
      resolvedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      timeline: [
        {
          status: 'Reported',
          note: 'SOS report filed by Sandeep Verma',
          actorName: 'Sandeep Verma',
        },
        {
          status: 'Resolved',
          note: 'Drainage cleared and underpass reopened to traffic.',
          actorName: coordinator.name,
          actorId: coordinator._id,
        },
      ],
    },
  ]);

  return {
    coordinator,
    resourcesCount: resources.length,
    incidentsCount: incidents.length,
  };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB(env.mongoUri);
      const summary = await seedDatabase({ reset: true });
      console.log(
        `Seeded ReliefGrid: ${summary.resourcesCount} resource hubs, ${summary.incidentsCount} incidents, demo login: coordinator@reliefgrid.org / Relief@2026`
      );
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('Seed failed:', err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };
