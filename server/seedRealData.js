import { localMongo } from './config/localMongo.js';
import 'dotenv/config';
import mongoose from 'mongoose';
import Alumni from './models/Alumni.js';
import Opportunity from './models/Opportunity.js';

const checkedOn = new Date('2026-11-25T12:00:00.000Z');
const alumniProfiles = [
  // Public degree and career details from the IIT Delhi Alumni Relations annual report.
  { key: 'iitd-ashutosh-sabharwal', name: 'Ashutosh Sabharwal', role: 'Professor', company: 'Rice University', graduationYear: 1993, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-aarti-gupta', name: 'Aarti Gupta', role: 'Professor', company: 'Princeton University', graduationYear: 1985, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-pavan-kumar-jain', name: 'Pavan Kumar Jain', role: 'Managing Director', company: 'INOX Air Products', graduationYear: 1972, department: 'Chemical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-gurtej-sandhu', name: 'Gurtej S. Sandhu', role: 'Senior Fellow & Vice President', company: 'Micron Technology', graduationYear: 1985, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-nalin-shinghal', name: 'Nalin Shinghal', role: 'Chairman & Managing Director', company: 'Bharat Heavy Electricals Limited', graduationYear: 1985, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-aayush-jain', name: 'Aayush Jain', role: 'Assistant Professor', company: 'Carnegie Mellon University', graduationYear: 2013, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-ananth-govind-rajan', name: 'Ananth Govind Rajan', role: 'Assistant Professor', company: 'Indian Institute of Science, Bengaluru', graduationYear: 2013, department: 'Chemical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Annual Report 2024', sourceUrl: 'https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf', verified: '2024-12-01' },
  { key: 'iitd-amit-lodha', name: 'Amit Lodha', role: 'Indian Police Service officer · Bihar cadre', company: 'Government of Bihar', graduationYear: 1995, department: 'Civil Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Distinguished Alumni Awards', sourceUrl: 'https://alumni.iitd.ac.in/distinguished-alum-awards', verified: '2026-11-25' },
  { key: 'iitd-rajasekhar-balasubramanian', name: 'Rajasekhar Balasubramanian', role: 'Distinguished alumnus', company: '', graduationYear: 1985, department: 'Chemical Instrumentation', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Distinguished Alumni Awards', sourceUrl: 'https://alumni.iitd.ac.in/distinguished-alum-awards', verified: '2026-11-25' },
  { key: 'iitd-ravi-prasher', name: 'Ravi Prasher', role: 'Distinguished alumnus', company: '', graduationYear: 1995, department: 'Mechanical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Distinguished Alumni Awards', sourceUrl: 'https://alumni.iitd.ac.in/distinguished-alum-awards', verified: '2026-11-25' },
  { key: 'iitd-shrikant-joshi', name: 'Shrikant Joshi', role: 'Distinguished alumnus', company: '', graduationYear: 1981, department: 'Textile Technology', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Distinguished Alumni Awards', sourceUrl: 'https://alumni.iitd.ac.in/distinguished-alum-awards', verified: '2026-11-25' },
  { key: 'iitd-vivek-raghavan', name: 'Vivek Raghavan', role: 'Distinguished alumnus', company: '', graduationYear: 1989, department: 'Electrical Engineering', institution: 'Indian Institute of Technology Delhi', sourceName: 'IIT Delhi Alumni Relations · Distinguished Alumni Awards', sourceUrl: 'https://alumni.iitd.ac.in/distinguished-alum-awards', verified: '2026-11-25' },
  // IIT Bombay's institutional presentation lists these alumni and professional affiliations (June 2024).
  { key: 'iitb-kanwal-rekhi', name: 'Kanwal Rekhi', role: 'Managing Director', company: 'Inventus Capital Partners', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-shantanu-rastogi', name: 'Shantanu Rastogi', role: 'Managing Director & Head, India', company: 'General Atlantic', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-ramesh-mangaleswaran', name: 'Ramesh Mangaleswaran', role: 'Senior Partner Emeritus', company: 'McKinsey & Company', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-romesh-wadhwani', name: 'Romesh Wadhwani', role: 'Chairman & CEO', company: 'Symphony Technology Group', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-bhavish-aggarwal', name: 'Bhavish Aggarwal', role: 'Co-founder', company: 'Ola Cabs and Ola Electric', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-viral-acharya', name: 'Viral Acharya', role: 'Former Deputy Governor', company: 'Reserve Bank of India', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-nitesh-tiwari', name: 'Nitesh Tiwari', role: 'Film director and screenwriter', company: 'Indian film industry', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'iitb-sharad-saraf', name: 'Sharad Saraf', role: 'Founder & Managing Director', company: 'Technocraft Industries', institution: 'Indian Institute of Technology Bombay', sourceName: 'IIT Bombay · Institutional Presentation (June 2024)', sourceUrl: 'https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf', verified: '2024-06-11' },
  { key: 'bits-anudeep-durishetty', name: 'Anudeep Durishetty', role: 'Young Alumnus Achievement Award recipient · 2026', institution: 'Birla Institute of Technology & Science, Pilani', cohort: '2007 / 2011', sourceName: 'BITS Pilani · Young Alumnus Achievement Awards', sourceUrl: 'https://www.bits-pilani.ac.in/alumni/', verified: '2026-11-25' },
  { key: 'bits-divya-nawale', name: 'Divya Nawale', role: 'Young Alumnus Achievement Award recipient · 2026', institution: 'Birla Institute of Technology & Science, Pilani', cohort: '2003 / 2007', sourceName: 'BITS Pilani · Young Alumnus Achievement Awards', sourceUrl: 'https://www.bits-pilani.ac.in/alumni/', verified: '2026-11-25' },
  { key: 'bits-debajyoti-datta', name: 'Debajyoti Datta', role: 'Young Alumnus Achievement Award recipient · 2026', institution: 'Birla Institute of Technology & Science, Pilani', cohort: '2010 / 2014', sourceName: 'BITS Pilani · Young Alumnus Achievement Awards', sourceUrl: 'https://www.bits-pilani.ac.in/alumni/', verified: '2026-11-25' },
  { key: 'bits-abhay-egoor', name: 'Abhay Egoor', role: 'Young Alumnus Achievement Award recipient · 2026', institution: 'Birla Institute of Technology & Science, Pilani', cohort: '2006 / 2010', sourceName: 'BITS Pilani · Young Alumnus Achievement Awards', sourceUrl: 'https://www.bits-pilani.ac.in/alumni/', verified: '2026-11-25' },
  { key: 'bits-krishna-teja-penamakuru', name: 'Krishna Teja Penamakuru', role: 'Young Alumnus Achievement Award recipient · 2026', institution: 'Birla Institute of Technology & Science, Pilani', cohort: '2006 / 2010', sourceName: 'BITS Pilani · Young Alumnus Achievement Awards', sourceUrl: 'https://www.bits-pilani.ac.in/alumni/', verified: '2026-11-25' },
];

const careerListings = [
  { key: 'microsoft-principal-applied-scientist-1970393557075943', title: 'Principal Applied Scientist', company: 'Microsoft', description: 'Lead applied-science strategy for large-scale recommendations and decision systems across Microsoft Advertising.', location: 'Bengaluru, Karnataka, India', workMode: 'Hybrid', link: 'https://apply.careers.microsoft.com/careers/job/1970393557075943?hl=en', sourceUrl: 'https://apply.careers.microsoft.com/careers/job/1970393557075943?hl=en' },
  { key: 'microsoft-principal-software-engineering-manager-1970393557075875', title: 'Principal Software Engineering Manager', company: 'Microsoft', description: 'Lead Azure Native Integrations teams building partner onboarding, provisioning, and AI-driven platform experiences.', location: 'Bengaluru, Karnataka, India', workMode: 'Hybrid', link: 'https://apply.careers.microsoft.com/careers/job/1970393557075875?hl=en', sourceUrl: 'https://apply.careers.microsoft.com/careers/job/1970393557075875?hl=en' },
  { key: 'microsoft-data-center-technician-1970393557075208', title: 'Data Center Technician', company: 'Microsoft', description: 'Install, diagnose, troubleshoot, and maintain data-center equipment while supporting operational service quality.', location: 'Mumbai, Maharashtra, India', workMode: 'On-site', link: 'https://apply.careers.microsoft.com/careers/job/1970393557075208?hl=en', sourceUrl: 'https://apply.careers.microsoft.com/careers/job/1970393557075208?hl=en' },
];

async function ensureEmailIndexAllowsPublicProfiles() {
  const indexes = await Alumni.collection.indexes();
  const emailIndex = indexes.find((index) => index.key?.email === 1);
  if (emailIndex && !emailIndex.sparse) await Alumni.collection.dropIndex(emailIndex.name);
  await Alumni.collection.createIndex({ email: 1 }, { unique: true, sparse: true, name: 'email_1' });
  await Alumni.collection.createIndex({ sourceKey: 1 }, { unique: true, sparse: true, name: 'sourceKey_1' });
}

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in .env before seeding.');
  await mongoose.connect(localMongo(process.env.MONGODB_URI));
  await ensureEmailIndexAllowsPublicProfiles();

  let alumniAdded = 0;
  for (const profile of alumniProfiles) {
    const { key, verified, ...details } = profile;
    const row = await Alumni.findOne({ sourceKey: key }) || new Alumni({ sourceKey: key });
    Object.assign(row, details, {
      sourceKey: key,
      sourcePublishedYear: Number(String(verified).slice(0, 4)),
      sourceVerifiedAt: checkedOn,
      recordOrigin: 'public',
      status: 'Public profile',
    });
    await row.save();
    alumniAdded += 1;
  }

  let jobsAdded = 0;
  for (const listing of careerListings) {
    const { key, ...details } = listing;
    const row = await Opportunity.findOne({ sourceUrl: details.sourceUrl }) || new Opportunity({ sourceUrl: details.sourceUrl });
    Object.assign(row, details, {
      type: 'job',
      employmentType: 'Full-time',
      sourceName: 'Microsoft Careers',
      sourceCheckedAt: checkedOn,
      recordOrigin: 'curated',
      expiresAt: new Date(checkedOn.getTime() + 30 * 86400000),
    });
    await row.save();
    jobsAdded += 1;
  }

  console.log(`Upserted ${alumniAdded} institution-sourced alumni profiles and ${jobsAdded} official Microsoft India career listings. No contact emails were added.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
