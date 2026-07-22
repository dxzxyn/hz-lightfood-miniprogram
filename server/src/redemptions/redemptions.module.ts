import { Module, OnModuleInit } from '@nestjs/common'
import { RedemptionsService } from './redemptions.service'
import { RedemptionsController } from './redemptions.controller'
import { PrismaModule } from '../prisma/prisma.module'
import { UsersModule } from '../users/users.module'

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [RedemptionsController],
  providers: [RedemptionsService],
  exports: [RedemptionsService],
})
export class RedemptionsModule implements OnModuleInit {
  constructor(private readonly redemptionsService: RedemptionsService) {}

  async onModuleInit() {
    await this.redemptionsService.seedDefaultItems()
  }
}
