import 'dotenv/config';
import mongoose from 'mongoose';
import Alumni from './models/Alumni.js';
import Event from './models/Event.js';

const samplePeople = [
  ['Aarav Sharma','Software Engineer','Indore Product Lab',2022,'Computer Science','Indore, Madhya Pradesh'],
  ['Ananya Patel','UX Designer','Sample Design Studio',2021,'Design','Ahmedabad, Gujarat'],
  ['Rohan Verma','Data Analyst','Central India Analytics',2020,'Computer Science','Pune, Maharashtra'],
  ['Isha Gupta','Marketing Associate','Sample Growth Co.',2023,'Management','Bhopal, Madhya Pradesh'],
  ['Kabir Singh','Cloud Engineer','Indore Product Lab',2019,'Computer Science','Bengaluru, Karnataka'],
  ['Meera Joshi','Product Manager','Sample Product Works',2018,'Management','Mumbai, Maharashtra'],
  ['Arjun Nair','Cybersecurity Analyst','Central India Analytics',2021,'Information Technology','Hyderabad, Telangana'],
  ['Diya Shah','Business Analyst','Sample Growth Co.',2022,'Management','Indore, Madhya Pradesh'],
  ['Vihaan Rao','Full Stack Developer','Indore Product Lab',2017,'Computer Science','Pune, Maharashtra'],
  ['Aadhya Mishra','Visual Designer','Sample Design Studio',2024,'Design','Jaipur, Rajasthan'],
  ['Reyansh Kulkarni','DevOps Engineer','Central India Analytics',2016,'Information Technology','Bengaluru, Karnataka'],
  ['Saanvi Desai','People Operations Associate','Sample Growth Co.',2023,'Management','Surat, Gujarat'],
  ['Aditya Choudhary','Mobile App Developer','Indore Product Lab',2020,'Computer Science','Indore, Madhya Pradesh'],
  ['Myra Banerjee','Research Associate','Central India Analytics',2019,'Engineering','Kolkata, West Bengal'],
  ['Ishaan Kapoor','Solutions Architect','Indore Product Lab',2015,'Information Technology','Gurugram, Haryana'],
  ['Kiara Reddy','Content Strategist','Sample Growth Co.',2022,'Management','Hyderabad, Telangana'],
  ['Atharv Jain','Machine Learning Engineer','Central India Analytics',2021,'Computer Science','Bengaluru, Karnataka'],
  ['Sara Khan','Financial Analyst','Sample Growth Co.',2018,'Management','Indore, Madhya Pradesh'],
  ['Dev Malhotra','QA Engineer','Indore Product Lab',2017,'Information Technology','Noida, Uttar Pradesh'],
  ['Tara Iyer','Frontend Developer','Indore Product Lab',2024,'Computer Science','Chennai, Tamil Nadu'],
  ['Yash Thakur','Operations Manager','Sample Growth Co.',2016,'Management','Nagpur, Maharashtra'],
  ['Nisha Soni','Product Designer','Sample Design Studio',2020,'Design','Indore, Madhya Pradesh'],
  ['Krish Bhat','Database Engineer','Central India Analytics',2019,'Computer Science','Bengaluru, Karnataka'],
  ['Avni Saxena','Talent Partner','Sample Growth Co.',2021,'Management','Delhi, Delhi'],
  ['Parth Mehta','Embedded Systems Engineer','Indore Product Lab',2015,'Engineering','Ahmedabad, Gujarat'],
  ['Riya Thomas','Technical Writer','Central India Analytics',2023,'Information Technology','Kochi, Kerala'],
  ['Neil Fernandes','Startup Founder','Indore Product Lab',2014,'Management','Mumbai, Maharashtra'],
  ['Pooja Yadav','Digital Campaign Manager','Sample Growth Co.',2017,'Management','Indore, Madhya Pradesh'],
  ['Manav Pillai','Backend Developer','Indore Product Lab',2025,'Computer Science','Bengaluru, Karnataka'],
  ['Zoya Qureshi','Interaction Designer','Sample Design Studio',2024,'Design','Bhopal, Madhya Pradesh'],
];

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data can only be seeded in development.');
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env before seeding.');
  await mongoose.connect(process.env.MONGODB_URI);
  let added = 0;
  for (const [name, role, company, graduationYear, department, location] of samplePeople) {
    const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
    const email = `${slug}@alumni.example`;
    const result = await Alumni.updateOne({ email }, { $setOnInsert: {
      name, email, role, company, graduationYear, department, location,
      status: 'Connected', recordOrigin: 'sample',
    } }, { upsert: true });
    added += result.upsertedCount || 0;
  }
  const events = [
    { title: 'Indore Alumni Coffee Meetup', days: 18, format: 'In person', location: 'Indore, Madhya Pradesh', description: 'An easygoing catch-up for alumni in and around Indore.' },
    { title: 'Building Your First Product Team', days: 35, format: 'Virtual', location: 'Online community session', description: 'A practical conversation about early product teams, hiring, and learning from the first launch.' },
    { title: 'Alumni Career Stories', days: 62, format: 'Hybrid', location: 'Indore, Madhya Pradesh · Online', description: 'Alumni share the unexpected turns, lessons, and people that shaped their careers.' },
  ];
  let eventCount = 0;
  for (const sample of events) {
    const result = await Event.updateOne({ title: sample.title, recordOrigin: 'sample' }, { $setOnInsert: {
      ...sample, date: new Date(Date.now() + sample.days * 86400000), capacity: 80, recordOrigin: 'sample',
    } }, { upsert: true });
    eventCount += result.upsertedCount || 0;
  }
  console.log(`Added ${added} illustrative alumni profiles and ${eventCount} sample events. No existing records were changed.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => { console.error(error.message); await mongoose.disconnect().catch(() => {}); process.exitCode = 1; });
