import { Module } from '@nestjs/common'
import { CheckInsService } from './check-ins.service'
import { CheckInsController } from './check-ins.controller'
import { PrismaModule } from '../prisma/prisma.module'
import { UsersModule } from '../users/users.module'

@Module({
  imports: [PrismaModule, UsersModule],
  controllers: [CheckInsController],
  providers: [CheckInsService],
  exports: [CheckInsService],
})
export class CheckInsModule {}
