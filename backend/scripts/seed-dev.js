import { env } from '../src/config/env.js';
import { connectDB, disconnectDB, sanitizeErrorMessage } from '../src/config/db.js';
import User from '../src/models/User.js';
import JobApplication, { APPLICATION_STATUSES, JOB_TYPES } from '../src/models/JobApplication.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function daysFromNow(days) {
  return new Date(Date.now() + days * MS_PER_DAY);
}

function buildSampleApplications(userId) {
  const companies = [
    'Northstar Cloud',
    'Apex Robotics',
    'Meridian Data',
    'Bluejay Health',
    'Cinder Security',
    'Verdant Energy',
    'Helios Payments',
    'Kestrel AI',
    'Harbor Logistics',
    'Lumen Analytics',
    'Cobalt Systems',
    'Orchid Commerce',
    'SignalForge',
    'Atlas Freight',
    'Beacon Bio',
    'Quarry Labs',
    'Juniper FinTech',
    'Summit Media',
    'Mosaic Grid',
    'Driftwood Travel',
    'Trellis Works',
    'Strata Networks',
    'Cascade Retail',
    'Pinnacle EdTech',
    'Horizon Aerospace',
  ];

  const positions = [
    'Full Stack Engineer',
    'Backend Developer',
    'Frontend Engineer',
    'Software Engineer II',
    'Platform Engineer',
    'Product Engineer',
    'Junior Web Developer',
    'API Engineer',
  ];

  const locations = [
    'Remote',
    'San Francisco, CA',
    'New York, NY',
    'Austin, TX',
    'Seattle, WA',
    'Boston, MA',
    'Chicago, IL (Hybrid)',
  ];

  return companies.map((company, idx) => {
    const status = APPLICATION_STATUSES[idx % APPLICATION_STATUSES.length];
    const jobType = JOB_TYPES[idx % JOB_TYPES.length];
    const location = jobType === 'remote' ? 'Remote' : locations[idx % locations.length];
    const position = positions[idx % positions.length];
    const appliedDate = daysFromNow(-(idx + 1) * 2);

    const doc = {
      user: userId,
      company,
      position,
      status,
      jobType,
      location,
      source: 'Seed Script',
      appliedDate,
      notes: `Sample application #${idx + 1} for ${company}.`,
    };

    if (idx % 4 === 0) {
      doc.followUpDate = idx === 0 ? daysFromNow(-2) : daysFromNow((idx % 10) + 1);
    }

    if (status === 'interview' || idx % 5 === 1) {
      doc.interviews = [
        {
          scheduledAt: idx === 1 ? daysFromNow(-1) : daysFromNow((idx % 12) + 1),
          type: idx % 2 === 0 ? 'technical' : 'hr',
          status: 'scheduled',
          link: 'https://meet.example.com/interview-room',
          notes: 'Prepare system design and project walkthrough.',
        },
      ];
    }

    if (status === 'assessment' || idx % 6 === 2) {
      doc.assessments = [
        {
          title: `${company} Coding Challenge`,
          dueDate: idx === 2 ? daysFromNow(-3) : daysFromNow((idx % 9) + 2),
          platform: idx % 2 === 0 ? 'HackerRank' : 'CodeSignal',
          status: 'pending',
          link: 'https://assessments.example.com/challenge',
          notes: '90-minute timed assessment.',
        },
      ];
    }

    return doc;
  });
}

async function run() {
  if (env.isProduction) {
    console.error('[seed] Refusing to run seed script in production (NODE_ENV=production).');
    process.exit(1);
  }

  const isClean = process.argv.includes('--clean');
  const rawEmail = (process.env.SEED_EMAIL || '').trim().toLowerCase();
  const rawPassword = process.env.SEED_PASSWORD || '';

  if (!rawEmail || !rawEmail.endsWith('@example.com')) {
    console.error('[seed] SEED_EMAIL is required and must end with @example.com.');
    process.exit(1);
  }

  if (!isClean && rawPassword.length < 8) {
    console.error('[seed] SEED_PASSWORD environment variable (min 8 chars) is required.');
    process.exit(1);
  }

  await connectDB(env.mongoUri);

  try {
    let user = await User.findOne({ email: rawEmail });

    if (isClean) {
      if (!user) {
        console.log('[seed] No matching user found. Nothing to clean.');
        return;
      }
      const nonSeedCount = await JobApplication.countDocuments({
        user: user._id,
        source: { $ne: 'Seed Script' },
      });
      if (nonSeedCount > 0) {
        console.error(
          `[seed] Refusing to clean ${rawEmail}: found ${nonSeedCount} non-seeded applications.`
        );
        process.exit(1);
      }
      const deletedJobs = await JobApplication.deleteMany({ user: user._id });
      await User.deleteOne({ _id: user._id });
      console.log(
        `[seed] Cleaned user and ${deletedJobs.deletedCount} seeded job applications for ${rawEmail}.`
      );
      return;
    }

    if (!user) {
      user = await User.create({
        name: 'Seed Dev User',
        email: rawEmail,
        password: rawPassword,
      });
      console.log(`[seed] Created user for ${rawEmail}.`);
    } else {
      console.log(`[seed] Reusing existing user for ${rawEmail}.`);
    }

    const existingCount = await JobApplication.countDocuments({ user: user._id });
    if (existingCount > 0) {
      console.log(
        `[seed] User already has ${existingCount} applications. Skipping insert to stay idempotent.`
      );
      return;
    }

    const samples = buildSampleApplications(user._id);
    const inserted = await JobApplication.insertMany(samples);
    console.log(`[seed] Inserted ${inserted.length} sample job applications for ${rawEmail}.`);
  } finally {
    await disconnectDB();
  }
}

run().catch((err) => {
  console.error('[seed] Failed:', sanitizeErrorMessage(err));
  process.exit(1);
});
