export interface StudyTest {
  id: string;
  householdId: string;
  memberId: string | null;
  title: string;
  subject: string;
  testDate: string | null;
  objectives: string[];
  revision: number;
  createdAt: string;
}

export interface StudyTestFields {
  memberId: string;
  title: string;
  subject: string;
  testDate: string | null;
  objectives: string[];
}
