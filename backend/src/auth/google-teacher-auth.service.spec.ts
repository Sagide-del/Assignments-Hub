import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { GoogleTeacherAuthService } from './google-teacher-auth.service';

const credential = 'signed-google-id-token-for-test-only';
const registration = { phone: '+254712345678', teaching_subjects: [{ grade: 7, subject: 'Mathematics' }] };
const googleTicket = (overrides: Record<string, unknown> = {}) => ({
  getPayload: () => ({
    sub: 'google-subject-123', email: 'teacher@example.com', email_verified: true,
    issuer: 'https://accounts.google.com', name: 'Google Teacher', ...overrides,
  }),
});

describe('GoogleTeacherAuthService', () => {
  const prisma = { user: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() } } as any;
  const teachers = { registerGoogle: jest.fn() } as any;
  const auth = { issueIndependentTeacherSession: jest.fn() } as any;
  const config = { get: jest.fn(() => 'google-client-id.apps.googleusercontent.com') } as any;
  let service: GoogleTeacherAuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    config.get.mockReturnValue('google-client-id.apps.googleusercontent.com');
    service = new GoogleTeacherAuthService(config, prisma, teachers, auth);
    (service as any).client.verifyIdToken = jest.fn().mockResolvedValue(googleTicket());
  });

  it('creates an isolated teacher only from a verified Google identity', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findFirst.mockResolvedValue(null);
    const created = { id: 21, schoolId: 8, name: 'Google Teacher', email: 'teacher@example.com', role: 'TEACHER', isIndependentTeacher: true, isActive: true, admissionNumber: null, grade: null, isIndependentTrial: false };
    teachers.registerGoogle.mockResolvedValue(created);
    auth.issueIndependentTeacherSession.mockResolvedValue({ accessToken: 'access' });

    await expect(service.authenticate({ credential, registration } as any)).resolves.toEqual({ accessToken: 'access' });
    expect(teachers.registerGoogle).toHaveBeenCalledWith(
      { name: 'Google Teacher', email: 'teacher@example.com', googleSub: 'google-subject-123' }, registration,
    );
    expect(auth.issueIndependentTeacherSession).toHaveBeenCalledWith(created, undefined);
  });

  it('requires the existing password before linking a matching independent teacher', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findFirst.mockResolvedValue({ id: 5, email: 'teacher@example.com', role: 'TEACHER', isIndependentTeacher: true, passwordHash: 'hash' });
    await expect(service.authenticate({ credential } as any)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects unverified Google emails before it can create or link an account', async () => {
    (service as any).client.verifyIdToken.mockResolvedValue(googleTicket({ email_verified: false }));
    await expect(service.authenticate({ credential, registration } as any)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(teachers.registerGoogle).not.toHaveBeenCalled();
  });

  it('does not link a Google account to school-managed or administrator identities', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findFirst.mockResolvedValue({ id: 3, role: 'SCHOOL_ADMIN', isIndependentTeacher: false });
    await expect(service.authenticate({ credential } as any)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
