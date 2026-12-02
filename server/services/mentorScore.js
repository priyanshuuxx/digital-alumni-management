const normalize = value => String(value || '').trim().toLowerCase().replace(/\.js$/, 'js');
const terms = values => [...new Set(values.map(normalize).filter(Boolean))];
export function scoreMentor(student, mentor) {
  const skills = terms([...student.skills, ...student.desiredSkills]);
  const interests = terms([...student.careerInterests, student.targetRole]);
  const topics = terms(student.mentorshipTopics);
  const availableSkills = new Set(terms(mentor.skills));
  const availableTopics = new Set(terms(mentor.mentorshipTopics));
  const domain = terms([mentor.jobTitle, mentor.employmentSector]);
  const matchingSkills = skills.filter(skill => availableSkills.has(skill));
  const matchedInterests = interests.filter(interest => domain.some(value=>value.includes(interest)));
  const matchedTopics = topics.filter(topic => availableTopics.has(topic));
  const departmentMatch = Boolean(student.department && normalize(student.department) === normalize(mentor.department));
  const ratio = (found, all) => all.length ? found.length / all.length : 0;
  const matchScore = Math.round(40*ratio(matchingSkills,skills) + 30*ratio(matchedInterests,interests) +
    15*ratio(matchedTopics,topics) + (departmentMatch?10:0) + (mentor.openToMentoring?5:0));
  return {matchScore,matchingSkills,matchedInterests,matchedTopics,departmentMatch};
}
