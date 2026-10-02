import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('[SEED] Starting RepairFlow database seed...');

  // Clean existing data in reverse order of foreign keys
  await prisma.visit.deleteMany();
  await prisma.repairJob.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

  // 1. Create Users
  const owner = await prisma.user.create({
    data: {
      name: 'Rajesh Gupta',
      email: 'owner@repairflow.local',
      passwordHash: defaultPasswordHash,
      role: 'OWNER',
      phone: '+91 98111 22334',
      isActive: true,
    },
  });

  const staff = await prisma.user.create({
    data: {
      name: 'Sunita Patel',
      email: 'staff@repairflow.local',
      passwordHash: defaultPasswordHash,
      role: 'STAFF',
      phone: '+91 98222 33445',
      isActive: true,
    },
  });

  const techRavi = await prisma.user.create({
    data: {
      name: 'Ravi Kumar',
      email: 'ravi@repairflow.local',
      passwordHash: defaultPasswordHash,
      role: 'TECHNICIAN',
      phone: '+91 98333 44556',
      isActive: true,
    },
  });

  const techAnita = await prisma.user.create({
    data: {
      name: 'Anita Sharma',
      email: 'anita@repairflow.local',
      passwordHash: defaultPasswordHash,
      role: 'TECHNICIAN',
      phone: '+91 98444 55667',
      isActive: true,
    },
  });

  const techVikram = await prisma.user.create({
    data: {
      name: 'Vikram Singh',
      email: 'vikram@repairflow.local',
      passwordHash: defaultPasswordHash,
      role: 'TECHNICIAN',
      phone: '+91 98555 66778',
      isActive: true,
    },
  });

  console.log('[SEED] Created 5 users (1 Owner, 1 Staff, 3 Technicians).');

  // 2. Create Customers
  const customersData = [
    {
      name: 'Rahul Sharma',
      phone: '+91 98765 43210',
      address: 'Flat 402, Green Glen Heights, Bellandur, Bangalore',
      notes: 'Prefers morning visits before 11 AM. Gate code #4020.',
    },
    {
      name: 'Priya Mehta',
      phone: '+91 98123 45678',
      address: 'Villa 12, Palm Meadows, Whitefield, Bangalore',
      notes: 'Customer requested technician call 15 minutes before arrival.',
    },
    {
      name: 'Amit Verma',
      phone: '+91 97234 56789',
      address: 'B-204, Salarpuria Symphony, Electronic City, Bangalore',
      notes: 'Has pet dog; keep entrance door closed.',
    },
    {
      name: 'Neha Joshi',
      phone: '+91 99345 67890',
      address: '74, 4th Cross, Indiranagar 1st Stage, Bangalore',
      notes: 'Repeat customer since 2024. Prompt payer.',
    },
    {
      name: 'Suresh Reddy',
      phone: '+91 98456 78901',
      address: '15/2, 17th Main, HSR Layout Sector 3, Bangalore',
      notes: 'Commercial kitchen equipment in home office.',
    },
    {
      name: 'Kavita Rao',
      phone: '+91 97567 89012',
      address: 'Tower 3, Flat 1102, Prestige Shantiniketan, Whitefield',
      notes: 'Only available weekends or after 6 PM on weekdays.',
    },
    {
      name: 'Deepak Nair',
      phone: '+91 98678 90123',
      address: '301, Brigade Millennium, JP Nagar 7th Phase, Bangalore',
      notes: 'Elderly resident; please ring doorbell patiently.',
    },
    {
      name: 'Ananya Sengupta',
      phone: '+91 99789 01234',
      address: '22, Koramangala 4th Block, Bangalore',
      notes: 'Appliance is under extended warranty coverage.',
    },
    {
      name: 'Manoj Tiwari',
      phone: '+91 98890 12345',
      address: 'Flat 505, Sobha Silicon Oasis, Hosa Road, Bangalore',
      notes: 'Front desk requires technician ID card for entry.',
    },
    {
      name: 'Pooja Kapoor',
      phone: '+91 97901 23456',
      address: '88, 100 Feet Road, HAL 2nd Stage, Bangalore',
      notes: 'Inquired about annual maintenance contract for ACs.',
    },
    {
      name: 'Rohit Malhotra',
      phone: '+91 98012 34567',
      address: 'C-101, Purva Riviera, Marathahalli, Bangalore',
      notes: 'Tenant residing; landlord authorizes repairs up to Rs 5000.',
    },
    {
      name: 'Shalini Deshmukh',
      phone: '+91 99123 78945',
      address: 'Flat 603, Godrej Woodsman Estate, Hebbal, Bangalore',
      notes: 'Prefers digital receipts sent to WhatsApp.',
    },
  ];

  const customers = [];
  for (const c of customersData) {
    const customer = await prisma.customer.create({ data: c });
    customers.push(customer);
  }
  console.log(`[SEED] Created ${customers.length} customers.`);

  // 3. Create Repair Jobs & Visits
  const now = new Date();
  const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0));
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

  const jobsData = [
    {
      jobNumber: 'RF-1001',
      customerIndex: 0, // Rahul Sharma
      technicianId: techRavi.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Front-load washer drum not spinning during wash or rinse cycles. Displays error code E04.',
      status: 'COMPLETED',
      preferredVisitDate: new Date('2026-09-20T10:00:00Z'),
      notes: 'Customer reported smoke smell previously.',
      visits: [
        {
          technicianId: techRavi.id,
          visitedAt: new Date('2026-09-20T10:30:00Z'),
          diagnosis: 'Drive motor windings shorted; carbon brushes completely worn down.',
          workPerformed: 'Tested electrical continuity, checked PCB signals, dismounted damaged motor.',
          componentsReplaced: null,
          notes: 'Motor needs replacement. Sourced part from warehouse for tomorrow.',
          outcome: 'Diagnosis completed; replacement motor required.',
        },
        {
          technicianId: techRavi.id,
          visitedAt: new Date('2026-09-21T11:00:00Z'),
          diagnosis: 'Confirmed motor failure; new OEM motor tested on bench.',
          workPerformed: 'Installed new motor, calibrated drive belt tension, ran full 15-minute diagnostic spin test.',
          componentsReplaced: 'OEM Washing Machine Drive Motor (Model WM-500W)',
          notes: 'Vibration levels normal. Customer satisfied.',
          outcome: 'Repair completed successfully and verified with customer.',
        },
      ],
    },
    {
      jobNumber: 'RF-1002',
      customerIndex: 1, // Priya Mehta
      technicianId: techVikram.id,
      applianceType: 'Refrigerator',
      problemDescription: 'Double-door refrigerator cooling compartment warm (16C), freezer working intermittently.',
      status: 'WAITING_FOR_PARTS',
      preferredVisitDate: new Date('2026-09-28T14:00:00Z'),
      waitingForPartsSince: fiveDaysAgo, // > 3 days -> REQUIRES ATTENTION
      notes: 'Urgent: Food spoiling in main compartment. Waiting for OEM timer switch.',
      visits: [
        {
          technicianId: techVikram.id,
          visitedAt: fiveDaysAgo,
          diagnosis: 'Defrost timer stuck in heating mode; evaporator coils completely frosted over blocking airflow.',
          workPerformed: 'Manually defrosted evaporator coils using heat gun, tested defrost bimetal sensor and heater element.',
          componentsReplaced: null,
          notes: 'Bimetal sensor and timer switch ordered from authorized distributor. ETA 2 days.',
          outcome: 'Temporary defrost performed; awaiting replacement defrost timer and thermal fuse.',
        },
      ],
    },
    {
      jobNumber: 'RF-1003',
      customerIndex: 2, // Amit Verma
      technicianId: techVikram.id,
      applianceType: 'Air Conditioner',
      problemDescription: '1.5 Ton Split AC indoor unit leaking water onto bedroom wooden flooring.',
      status: 'IN_PROGRESS',
      preferredVisitDate: new Date('2026-09-30T16:00:00Z'),
      followUpDate: twoDaysAgo, // Overdue follow-up!
      followUpCompleted: false,
      followUpNotes: 'Check with customer if indoor unit drip tray is still dry after heavy rain.',
      notes: 'Customer placed bucket under unit.',
      visits: [
        {
          technicianId: techVikram.id,
          visitedAt: new Date('2026-09-30T16:15:00Z'),
          diagnosis: 'Condensate drain pipe clogged with algae and biofilm build-up. Drain pan cracked near outlet.',
          workPerformed: 'Cleared drain line using pressurized nitrogen flush, sealed minor hairline crack on drip pan.',
          componentsReplaced: 'Drain hose fitting clamp',
          notes: 'Testing drainage flow with 2 liters water. Leak stopped, will monitor next 24 hours before closing.',
          outcome: 'Drain flushed; leak stabilized; final inspection visit scheduled.',
        },
      ],
    },
    {
      jobNumber: 'RF-1004',
      customerIndex: 3, // Neha Joshi
      technicianId: techAnita.id,
      applianceType: 'Microwave Oven',
      problemDescription: 'Microwave turns on, turntable spins and timer counts down, but food does not heat up.',
      status: 'COMPLETED',
      preferredVisitDate: new Date('2026-09-25T11:00:00Z'),
      notes: 'Device is 3 years old.',
      visits: [
        {
          technicianId: techAnita.id,
          visitedAt: new Date('2026-09-25T11:30:00Z'),
          diagnosis: 'High-voltage diode shorted and high-voltage capacitor blown.',
          workPerformed: 'Discharged high voltage capacitor safely, replaced diode and capacitor, measured microwave radiation leakage (safe).',
          componentsReplaced: 'HV Diode CL04-12, HV Capacitor 0.95uF 2100VAC',
          notes: 'Heated 250ml water to boiling in 90 seconds. Radiation survey passed.',
          outcome: 'Repair completed successfully.',
        },
      ],
    },
    {
      jobNumber: 'RF-1005',
      customerIndex: 4, // Suresh Reddy
      technicianId: techRavi.id,
      applianceType: 'Dishwasher',
      problemDescription: 'Dishwasher not draining water at the end of cycle. Error E24.',
      status: 'SCHEDULED',
      preferredVisitDate: todayDate,
      scheduledDate: todayDate,
      scheduledTime: '10:00 AM', // Scheduled for today!
      notes: 'First visit scheduled for today morning.',
      visits: [],
    },
    {
      jobNumber: 'RF-1006',
      customerIndex: 5, // Kavita Rao
      technicianId: null, // Unassigned
      applianceType: 'Washing Machine',
      problemDescription: 'Top-load washer making loud banging metallic noises during high-speed spin cycle.',
      status: 'PENDING',
      preferredVisitDate: new Date('2026-10-03T17:00:00Z'),
      notes: 'New job recorded by staff; needs technician assignment.',
      visits: [],
    },
    {
      jobNumber: 'RF-1007',
      customerIndex: 6, // Deepak Nair
      technicianId: techAnita.id,
      applianceType: 'Air Conditioner',
      problemDescription: 'Inverter AC tripping the main MCB breaker immediately upon turning on outdoor unit.',
      status: 'SCHEDULED',
      preferredVisitDate: todayDate,
      scheduledDate: todayDate,
      scheduledTime: '02:30 PM', // Scheduled for today!
      notes: 'Electrician checked home wiring and confirmed wiring is intact.',
      visits: [
        {
          technicianId: techAnita.id,
          visitedAt: new Date('2026-10-01T09:30:00Z'),
          diagnosis: 'Outdoor inverter IPM (Intelligent Power Module) board IGBT transistor shorted to ground.',
          workPerformed: 'Tested compressor windings (healthy at 1.8 ohms balanced). Removed faulty inverter control board.',
          componentsReplaced: null,
          notes: 'Sent inverter PCB to lab for component-level repair or replacement module.',
          outcome: 'Compressor isolated; inverter PCB removed for bench testing.',
        },
      ],
    },
    {
      jobNumber: 'RF-1008',
      customerIndex: 7, // Ananya Sengupta
      technicianId: techRavi.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Front door latch broken, door cannot be locked and machine will not start cycle.',
      status: 'WAITING_FOR_PARTS',
      preferredVisitDate: new Date('2026-09-29T15:00:00Z'),
      waitingForPartsSince: oneDayAgo, // Only 1 day ago -> NOT overdue (<3 days)
      notes: 'Door interlock switch handle plastic broken.',
      visits: [
        {
          technicianId: techRavi.id,
          visitedAt: oneDayAgo,
          diagnosis: 'Broken door lock mechanism and microswitch latch assembly.',
          workPerformed: 'Manually opened door to retrieve customer laundry. Inspected lock assembly.',
          componentsReplaced: null,
          notes: 'Part number DL-782-A ordered.',
          outcome: 'Door unlocked, waiting for OEM replacement lock assembly.',
        },
      ],
    },
    {
      jobNumber: 'RF-1009',
      customerIndex: 8, // Manoj Tiwari
      technicianId: techVikram.id,
      applianceType: 'Refrigerator',
      problemDescription: 'Refrigerator compressor constantly running hot and buzzing, no ice forming in freezer.',
      status: 'COMPLETED',
      preferredVisitDate: new Date('2026-09-18T12:00:00Z'),
      notes: 'Refrigerant leak suspected.',
      visits: [
        {
          technicianId: techVikram.id,
          visitedAt: new Date('2026-09-18T12:30:00Z'),
          diagnosis: 'Pin-hole leak in copper suction line; low R600a refrigerant pressure.',
          workPerformed: 'Pressurized system with nitrogen to locate leak, brazed copper joint, pulled deep vacuum to 500 microns.',
          componentsReplaced: 'Copper filter drier, R600a refrigerant charge (65g)',
          notes: 'Freezer temperature reached -18C within 45 minutes.',
          outcome: 'Refrigerant circuit repaired, recharged, and verified.',
        },
      ],
    },
    {
      jobNumber: 'RF-1010',
      customerIndex: 9, // Pooja Kapoor
      technicianId: null, // Unassigned
      applianceType: 'Microwave Oven',
      problemDescription: 'Sparking inside cooking chamber near the mica waveguide cover.',
      status: 'PENDING',
      preferredVisitDate: new Date('2026-10-04T11:00:00Z'),
      notes: 'Advised customer not to turn unit on until technician inspects.',
      visits: [],
    },
    {
      jobNumber: 'RF-1011',
      customerIndex: 10, // Rohit Malhotra
      technicianId: techAnita.id,
      applianceType: 'Water Purifier',
      problemDescription: 'RO Water purifier flow rate very slow; taste is salty and wastewater pipe continuous running.',
      status: 'COMPLETED',
      preferredVisitDate: new Date('2026-09-22T14:00:00Z'),
      notes: 'Annual filter change overdue.',
      visits: [
        {
          technicianId: techAnita.id,
          visitedAt: new Date('2026-09-22T14:30:00Z'),
          diagnosis: 'RO membrane fouled with high TDS scaling; sediment and pre-carbon filters choked.',
          workPerformed: 'Sanitized system, replaced sediment, pre-carbon, post-carbon filters, and RO membrane. Calibrated auto-flush valve.',
          componentsReplaced: '75 GPD RO Membrane, 5 Micron Sediment Filter, Activated Carbon Block',
          notes: 'Output TDS reduced from 420 ppm to 38 ppm. Flow rate restored to 12 LPH.',
          outcome: 'Full filter service completed.',
        },
      ],
    },
    {
      jobNumber: 'RF-1012',
      customerIndex: 11, // Shalini Deshmukh
      technicianId: techVikram.id,
      applianceType: 'Air Conditioner',
      problemDescription: 'AC cooling properly but producing foul musty smell whenever turned on.',
      status: 'CANCELLED',
      preferredVisitDate: new Date('2026-09-15T10:00:00Z'),
      notes: 'Customer had building maintenance clean filters instead and cancelled request.',
      visits: [
        {
          technicianId: techVikram.id,
          visitedAt: new Date('2026-09-15T11:00:00Z'),
          diagnosis: 'Air blower wheel accumulated thick organic mold layer. Requires antimicrobial coil wash.',
          workPerformed: 'Inspected indoor coil and blower with endoscope camera.',
          componentsReplaced: null,
          notes: 'Customer decided not to proceed with paid coil washing service.',
          outcome: 'Customer opted to cancel further repairs.',
        },
      ],
    },
    {
      jobNumber: 'RF-1013',
      customerIndex: 0, // Rahul Sharma (Second job for same customer to test history)
      technicianId: techVikram.id,
      applianceType: 'Air Conditioner',
      problemDescription: 'Living room AC remote sensor not responding; display shows 88 error.',
      status: 'SCHEDULED',
      preferredVisitDate: new Date('2026-10-02T15:00:00Z'),
      notes: 'Follow-up repair for existing customer.',
      visits: [],
    },
    {
      jobNumber: 'RF-1014',
      customerIndex: 1, // Priya Mehta (Second job for Priya)
      technicianId: techAnita.id,
      applianceType: 'Microwave Oven',
      problemDescription: 'Touch keypad buttons 3, 6, and Start not responding.',
      status: 'PENDING',
      preferredVisitDate: null,
      notes: 'Keypad membrane ribbon cable suspected.',
      visits: [],
    },
    {
      jobNumber: 'RF-1015',
      customerIndex: 3, // Neha Joshi (Second job for Neha)
      technicianId: techRavi.id,
      applianceType: 'Washing Machine',
      problemDescription: 'Water inlet valve leaking slowly even when machine is switched off.',
      status: 'IN_PROGRESS',
      preferredVisitDate: new Date('2026-10-01T14:00:00Z'),
      notes: 'Water supply tap turned off by customer.',
      visits: [
        {
          technicianId: techRavi.id,
          visitedAt: new Date('2026-10-01T14:30:00Z'),
          diagnosis: 'Solenoid inlet valve diaphragm torn from municipal water sediment.',
          workPerformed: 'Tested solenoid coil, flushed supply hose, prepared replacement dual solenoid valve.',
          componentsReplaced: 'Dual Solenoid Inlet Valve 220V',
          notes: 'Valve replaced, running test fill cycle.',
          outcome: 'Replaced inlet valve, verifying leak-free shutoff.',
        },
        {
          technicianId: techRavi.id,
          visitedAt: new Date(),
          diagnosis: 'Draft: Secondary inspection on drum vibration during fill',
          workPerformed: null,
          componentsReplaced: null,
          notes: 'Saved draft in progress while waiting for water pressure gauge',
          outcome: null,
          isDraft: true, // Draft visit!
        },
      ],
    },
  ];

  for (const j of jobsData) {
    const customer = customers[j.customerIndex];
    const job = await prisma.repairJob.create({
      data: {
        jobNumber: j.jobNumber,
        customerId: customer.id,
        technicianId: j.technicianId,
        applianceType: j.applianceType,
        problemDescription: j.problemDescription,
        preferredVisitDate: j.preferredVisitDate || null,
        scheduledDate: j.scheduledDate || null,
        scheduledTime: j.scheduledTime || null,
        waitingForPartsSince: j.waitingForPartsSince || null,
        followUpDate: j.followUpDate || null,
        followUpCompleted: j.followUpCompleted || false,
        followUpCompletedAt: j.followUpCompletedAt || null,
        followUpNotes: j.followUpNotes || null,
        status: j.status,
        notes: j.notes,
      },
    });

    for (const v of j.visits) {
      await prisma.visit.create({
        data: {
          repairJobId: job.id,
          technicianId: v.technicianId,
          visitedAt: v.visitedAt,
          diagnosis: v.diagnosis,
          workPerformed: v.workPerformed || null,
          componentsReplaced: v.componentsReplaced || null,
          notes: v.notes || null,
          outcome: v.outcome || null,
          isDraft: v.isDraft || false,
        },
      });
    }
  }

  console.log(`[SEED] Created ${jobsData.length} repair jobs with realistic visit records.`);
  console.log('[SEED] Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('[SEED] Failed to seed database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
