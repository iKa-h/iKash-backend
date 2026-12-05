import { ExecutionContext } from '@nestjs/common';
import { KycVerifiedGuard } from './kyc-verified.guard';
import { AppException, ErrorCode } from './errors';
import { PrismaService } from '../../prisma/prisma.service';
import { FeatureFlagService } from './feature-flags/feature-flag.service';

describe('KycVerifiedGuard', () => {
  const makeContext = (publicKey?: string) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user: publicKey ? { publicKey } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it('bypasses when KYC enforcement is disabled', async () => {
    const findUnique = jest.fn();
    const prisma = {
      appUser: { findUnique },
    } as unknown as PrismaService;
    const featureFlags = {
      isKycEnforcementEnabled: jest.fn().mockResolvedValue(false),
    } as unknown as FeatureFlagService;
    const guard = new KycVerifiedGuard(prisma, featureFlags);

    await expect(guard.canActivate(makeContext('GABC'))).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('allows approved users when enforcement is enabled', async () => {
    const prisma = {
      appUser: {
        findUnique: jest.fn().mockResolvedValue({ kycStatus: 'approved' }),
      },
    } as unknown as PrismaService;
    const featureFlags = {
      isKycEnforcementEnabled: jest.fn().mockResolvedValue(true),
    } as unknown as FeatureFlagService;
    const guard = new KycVerifiedGuard(prisma, featureFlags);

    await expect(guard.canActivate(makeContext('GABC'))).resolves.toBe(true);
  });

  it('throws KYC_REQUIRED when enforcement is enabled and user is not approved', async () => {
    const prisma = {
      appUser: {
        findUnique: jest.fn().mockResolvedValue({ kycStatus: 'pending' }),
      },
    } as unknown as PrismaService;
    const featureFlags = {
      isKycEnforcementEnabled: jest.fn().mockResolvedValue(true),
    } as unknown as FeatureFlagService;
    const guard = new KycVerifiedGuard(prisma, featureFlags);

    await expect(guard.canActivate(makeContext('GABC'))).rejects.toThrow(
      AppException,
    );
    await guard.canActivate(makeContext('GABC')).catch((err: AppException) => {
      expect(err.getResponse()).toEqual(
        expect.objectContaining({ error: ErrorCode.KYC_REQUIRED }),
      );
    });
  });
});
