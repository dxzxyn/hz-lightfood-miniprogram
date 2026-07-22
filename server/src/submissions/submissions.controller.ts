import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { SubmissionsService } from './submissions.service'
import { CreateSubmissionDto } from './dto/create-submission.dto'

@Controller('api/submissions')
export class SubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Post()
  async create(
    @Query('userId') userId: string,
    @Body() dto: CreateSubmissionDto,
  ) {
    if (!userId) {
      return { success: false, message: '请先登录' }
    }
    const submission = await this.submissionsService.create(userId, dto)
    return { success: true, submission }
  }

  @Get('my')
  async findMy(@Query('userId') userId: string) {
    if (!userId) {
      return { success: false, message: '请先登录' }
    }
    const list = await this.submissionsService.findByUser(userId)
    return { success: true, list }
  }

  @Get()
  async findAll() {
    const list = await this.submissionsService.findAll()
    return { success: true, list }
  }

  @Patch(':id/audit')
  async audit(
    @Param('id') id: string,
    @Body() body: { status: 'approved' | 'rejected'; reviewNote?: string },
  ) {
    const result = await this.submissionsService.audit(
      id,
      body.status,
      body.reviewNote,
    )
    return { success: true, ...result }
  }
}
