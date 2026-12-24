import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { GoogleTeacherAuthService } from './google-teacher-auth.service';

const credential = 'signed-google-id-token-for-test-only';
const registration = { phone: '+254712345678', teaching_subjects: [{ grade: 7, subject: 'Mathematics' }] };
const googleTicket = (overrides: Record<string, unknown> = {}) => ({
  getPayload: () => ({
    sub: 'google-subject-123', email: 'teacher@example.com', email_verified: true,
    iss: 'https://accounts.google.com', name: 'Google Teacher', ...overrides,
  }),
});

describe('GoogleTeacherAuthService', () => {
  const prisma = { user: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() } } as any;
  const teachers = { registerGoogle: jest.fn() } as any;
  const auth = { issueGoogleSession: jest.fn() } as any;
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
    prisma.user.findMany.mockResolvedValue([]);
    const created = { id: 21, schoolId: 8, name: 'Google Teacher', email: 'teacher@example.com', role: 'TEACHER', isIndependentTeacher: true, isActive: true, admissionNumber: null, grade: null, isIndependentTrial: false };
    teachers.registerGoogle.mockResolvedValue(created);
    auth.issueGoogleSession.mockResolvedValue({ accessToken: 'access' });

    await expect(service.authenticate({ credential, registration } as any)).resolves.toEqual({ accessToken: 'access' });
    expect(teachers.registerGoogle).toHaveBeenCalledWith(
      { name: 'Google Teacher', email: 'teacher@example.com', googleSub: 'google-subject-123' }, registration,
    );
    expect(auth.issueGoogleSession).toHaveBeenCalledWith(created, undefined);
  });

  it('requires the existing password before linking a matching independent teacher', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.findMany.mockResolvedValue([{ id: 5, email: 'teacher@example.com', role: 'TEACHER', isIndependentTeacher: true, passwordHash: 'hash' }]);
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
    prisma.user.findMany.mockResolvedValue([{ id: 3, role: 'SCHOOL_ADMIN', isIndependentTeacher: false }]);
    await expect(service.authenticate({ credential } as any)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  describe('teacher trainees', () => {
    const account = { create: jest.fn(), unknown: 'Create your trainee account first.' };
    const trainee = { id: 31, email: 'teacher@example.com', role: 'TEACHER_TRAINEE', isIndependentTeacher: false, isActive: true, googleSub: null, passwordHash: null as string | null };

    it('creates the account from the verified identity, never from what the page sent', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([]);
      account.create.mockResolvedValue(trainee);
      await service.signIn({ credential, email: 'someone@else.example' } as any, account);
      expect(account.create).toHaveBeenCalledWith({ name: 'Google Teacher', email: 'teacher@example.com', googleSub: 'google-subject-123' });
      expect(auth.issueGoogleSession).toHaveBeenCalledWith(trainee, undefined);
    });
    it('keeps the role an account already has, whichever page it came from', async () => {
      const teacher = { ...trainee, id: 5, role: 'TEACHER', isIndependentTeacher: true };
      prisma.user.findUnique.mockResolvedValue(teacher);
      await service.signIn({ credential }, account);
      expect(auth.issueGoogleSession).toHaveBeenCalledWith(teacher, undefined);
      expect(account.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
    it('links an existing trainee only after the right password', async () => {
      const passwordHash = await bcrypt.hash('a-long-password', 4);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([{ ...trainee, passwordHash }]);
      await expect(service.signIn({ credential }, account)).rejects.toBeInstanceOf(ConflictException);
      await expect(service.signIn({ credential, passwordConfirmation: 'wrong' }, account)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      await service.signIn({ credential, passwordConfirmation: 'a-long-password' }, account);
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 31 }, data: { googleSub: 'google-subject-123' } });
    });
    it('never moves an account from one Google identity to another, or picks between accounts that share an email', async () => {
      const passwordHash = await bcrypt.hash('a-long-password', 4), confirm = { credential, passwordConfirmation: 'a-long-password' };
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([{ ...trainee, passwordHash, googleSub: 'another-subject' }]);
      await expect(service.signIn(confirm, account)).rejects.toBeInstanceOf(ConflictException);
      prisma.user.findMany.mockResolvedValue([{ ...trainee, passwordHash }, { ...trainee, id: 32, role: 'STUDENT' }]);
      await expect(service.signIn(confirm, account)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
    it('checks that the token was issued for this application', async () => {
      prisma.user.findUnique.mockResolvedValue(trainee);
      await service.signIn({ credential }, account);
      expect((service as any).client.verifyIdToken).toHaveBeenCalledWith({ idToken: credential, audience: 'google-client-id.apps.googleusercontent.com' });
    });
  });
});
