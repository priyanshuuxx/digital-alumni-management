import { localMongo } from './config/localMongo.js';
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import Alumni from './models/Alumni.js';
import Conversation from './models/Conversation.js';
import Event from './models/Event.js';
import MentorshipRequest from './models/MentorshipRequest.js';
import Opportunity from './models/Opportunity.js';
import User from './models/User.js';

const firstNames = ['Aarav','Ananya','Rohan','Isha','Kabir','Meera','Arjun','Diya','Vihaan','Aadhya','Reyansh','Saanvi','Aditya','Myra','Ishaan','Kiara','Atharv','Sara','Dev','Tara'];
const lastNames = ['Sharma','Patel','Verma','Gupta','Singh','Joshi','Nair','Shah','Rao','Mishra'];
const roles = ['Software Engineer','Product Designer','Data Analyst','Cloud Engineer','Product Manager','Cybersecurity Analyst','Business Analyst','Full Stack Developer','Marketing Manager','Research Associate'];
const companies = ['Northstar Labs','BluePeak Systems','Civic Bridge','Vertex Health','CloudHarbor','Lumen Design','Orbit Analytics','Pioneer Works'];
const departments = ['Computer Science','Information Technology','Engineering','Design','Management'];
const locations = ['Bengaluru, Karnataka','Pune, Maharashtra','Mumbai, Maharashtra','Hyderabad, Telangana','Indore, Madhya Pradesh','Delhi, Delhi','Chennai, Tamil Nadu','Ahmedabad, Gujarat'];
const skills = ['React','Node.js','Python','Figma','Data analysis','Cloud','Leadership','Cybersecurity','Product strategy','SQL'];
const now = Date.now();

const people = Array.from({ length: 200 }, (_, index) => ({
  index,
  name: `${firstNames[index % firstNames.length]} ${lastNames[Math.floor(index / firstNames.length)]}`,
  email: `alumni.demo.${String(index + 1).padStart(3, '0')}@example.test`,
  department: departments[index % departments.length],
  role: roles[index % roles.length],
  company: companies[index % companies.length],
  location: locations[index % locations.length],
  graduationYear: 2015 + (index % 11),
  skills: [skills[index % skills.length], skills[(index + 3) % skills.length], skills[(index + 6) % skills.length]],
}));

async function seed() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data can only be seeded in development.');
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env before seeding.');
  await mongoose.connect(localMongo(process.env.MONGODB_URI));
  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  let alumniAdded = 0;
  let accountsAdded = 0;

  for (const person of people) {
    const userResult = await User.updateOne({ email: person.email }, { $setOnInsert: {
      name: person.name, email: person.email, passwordHash, role: 'alumni',
      graduationYear: person.graduationYear, department: person.department,
      company: person.company, jobTitle: person.role, location: person.location,
      skills: person.skills, careerInterests: person.skills.slice(0, 2),
      mentorshipTopics: ['Career planning', 'Portfolio review'], openToMentoring: person.index % 3 === 0,
      offerReferrals: person.index % 4 === 0, verificationStatus: 'verified',
      institution: 'Digital Alumni Demo College', enrollmentNumber: `DEMO-ALUM-${String(person.index + 1).padStart(3, '0')}`,
    } }, { upsert: true });
    accountsAdded += userResult.upsertedCount || 0;
    const alumniResult = await Alumni.updateOne({ email: person.email }, { $setOnInsert: {
      name: person.name, email: person.email, enrollmentNumber: `DEMO-ALUM-${String(person.index + 1).padStart(3, '0')}`,
      role: person.role, company: person.company, graduationYear: person.graduationYear,
      department: person.department, location: person.location, skills: person.skills,
      openToMentoring: person.index % 3 === 0, openToWork: person.index % 2 === 0,
      status: 'Connected', recordOrigin: 'sample', institution: 'Digital Alumni Demo College',
    } }, { upsert: true });
    alumniAdded += alumniResult.upsertedCount || 0;
  }

  await User.updateOne({ email: 'demo.student@alumni-demo.test' }, { $setOnInsert: {
    name: 'Demo Student', email: 'demo.student@alumni-demo.test', passwordHash, role: 'student',
    graduationYear: new Date().getFullYear() + 1, department: 'Computer Science',
    desiredSkills: ['React', 'Product strategy'], careerInterests: ['Product design', 'Technology'],
    institution: 'Digital Alumni Demo College', enrollmentNumber: 'DEMO-STUDENT-001', verificationStatus: 'not_required',
  } }, { upsert: true });
  await User.updateOne({ email: 'demo.admin@alumni-demo.test' }, { $setOnInsert: {
    name: 'Demo Administrator', email: 'demo.admin@alumni-demo.test', passwordHash,
    role: 'admin', verificationStatus: 'not_required', institution: 'Digital Alumni Demo College',
  } }, { upsert: true });

  const alumniAccounts = await User.find({ email: { $in: people.map((person) => person.email) } }).select('_id email').lean();
  const byEmail = new Map(alumniAccounts.map((account) => [account.email, account]));
  const student = await User.findOne({ email: 'demo.student@alumni-demo.test' }).select('_id').lean();

  let opportunitiesAdded = 0;
  for (let index = 0; index < 30; index += 1) {
    const author = byEmail.get(people[index].email);
    const officeVisit = index % 5 === 0;
    const title = officeVisit ? `Studio workplace visit ${index / 5 + 1}` : `${roles[index % roles.length]} ${index + 1}`;
    const result = await Opportunity.updateOne({ title, recordOrigin: 'community', company: people[index].company }, { $setOnInsert: {
      type: officeVisit ? 'office_visit' : 'job', title, company: people[index].company,
      description: `Illustrative community ${officeVisit ? 'workplace visit' : 'opportunity'} for local portfolio demonstrations.`,
      location: people[index].location, workMode: officeVisit ? 'On-site' : ['Hybrid', 'Remote', 'On-site'][index % 3],
      employmentType: officeVisit ? 'Visit' : ['Full-time', 'Internship', 'Graduate program'][index % 3],
      date: officeVisit ? new Date(now + (12 + index) * 86400000) : undefined,
      capacity: officeVisit ? 24 : 80, author: author?._id,
      expiresAt: new Date(now + (60 + index) * 86400000), recordOrigin: 'community',
      applications: student && index % 4 === 0 ? [{ student: student._id, message: 'Interested in this illustrative opportunity.', status: 'In review' }] : [],
    } }, { upsert: true });
    opportunitiesAdded += result.upsertedCount || 0;
  }

  let eventsAdded = 0;
  for (let index = 0; index < 16; index += 1) {
    const title = ['Alumni coffee meetup','Design portfolio review','Technology careers panel','Founders and builders evening'][index % 4] + ` ${index + 1}`;
    const attendees = alumniAccounts.slice(index * 5, index * 5 + 12).map((account) => account._id);
    if (student && index % 2 === 0) attendees.push(student._id);
    const result = await Event.updateOne({ title, recordOrigin: 'sample' }, { $setOnInsert: {
      title, description: 'Illustrative community gathering included for local portfolio demonstrations.',
      date: new Date(now + (7 + index * 6) * 86400000), format: ['In person', 'Virtual', 'Hybrid'][index % 3],
      location: ['Bengaluru','Online','Mumbai'][index % 3], capacity: 90, attendees, recordOrigin: 'sample',
    } }, { upsert: true });
    eventsAdded += result.upsertedCount || 0;
  }

  let conversationsAdded = 0;
  let requestsAdded = 0;
  if (student) {
    for (let index = 0; index < 50; index += 1) {
      const alum = byEmail.get(people[index].email);
      if (!alum) continue;
      const key = [String(student._id), String(alum._id)].sort().join(':');
      const conversationResult = await Conversation.updateOne({ key }, { $setOnInsert: {
        key, participants: [student._id, alum._id], messages: [
          { sender: alum._id, body: `Hello Demo Student. I am happy to share my experience in ${people[index].role}.`, createdAt: new Date(now - (index + 1) * 3600000) },
          { sender: student._id, body: 'Thank you. I would love to learn more about your career path.', readAt: new Date(), createdAt: new Date(now - index * 3500000) },
        ],
      } }, { upsert: true });
      conversationsAdded += conversationResult.upsertedCount || 0;
    }
    for (let index = 0; index < 20; index += 1) {
      const mentor = byEmail.get(people[index * 3].email);
      if (!mentor) continue;
      const result = await MentorshipRequest.updateOne({ requester: student._id, mentor: mentor._id, topic: `Career conversation ${index + 1}` }, { $setOnInsert: {
        requester: student._id, mentor: mentor._id, topic: `Career conversation ${index + 1}`,
        message: 'This is an illustrative mentorship request for the local portfolio demo.',
        status: index % 3 === 0 ? 'Accepted' : 'Pending', goal: 'Understand a practical next career step.',
      } }, { upsert: true });
      requestsAdded += result.upsertedCount || 0;
    }
  }

  console.log(`Demo data ready. Added ${alumniAdded} alumni records, ${accountsAdded} alumni accounts, ${opportunitiesAdded} opportunities, ${eventsAdded} events, ${conversationsAdded} conversations, and ${requestsAdded} mentorship requests.`);
  console.log('Demo member sign-in: demo.student@alumni-demo.test / DemoPass123!');
  console.log('Demo administrator sign-in: demo.admin@alumni-demo.test / DemoPass123!');
  await mongoose.disconnect();
}

seed().catch(async (error) => { console.error(error.message); await mongoose.disconnect().catch(() => {}); process.exitCode = 1; });
