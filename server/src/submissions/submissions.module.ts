import { Module } from '@nestjs/common'
import { SubmissionsService } from './submissions.service'
import { SubmissionsController } from './submissions.controller'
import { UsersModule } from '../users/users.module'

@Module({
  imports: [UsersModule],
  controllers: [SubmissionsController],
  providers: [SubmissionsService],
  exports: [SubmissionsService],
})
export class SubmissionsModule {}
