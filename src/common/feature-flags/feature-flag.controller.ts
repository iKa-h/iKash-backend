import { Controller, Get, Header, HttpCode, HttpStatus } from '@nestjs/common';
import {
  FeatureFlagService,
  type PublicFeatureFlags,
} from './feature-flag.service';

@Controller('feature-flags')
export class FeatureFlagController {
  constructor(private readonly featureFlags: FeatureFlagService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'public, max-age=30')
  async getPublicFlags(): Promise<PublicFeatureFlags> {
    return this.featureFlags.getPublicFlags();
  }
}
