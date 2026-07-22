import { Module } from '@nestjs/common'
import { FoodLogsService } from './food-logs.service'
import { FoodLogsController } from './food-logs.controller'
import { UsersModule } from '../users/users.module'

@Module({
  imports: [UsersModule],
  controllers: [FoodLogsController],
  providers: [FoodLogsService],
})
export class FoodLogsModule {}
