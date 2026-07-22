import { Controller, Post, Body } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { AuthService } from './auth.service'
import { WeappLoginDto } from './dto/weapp-login.dto'

@ApiTags('认证')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('weapp')
  @ApiOperation({ summary: '微信小程序登录' })
  weappLogin(@Body() dto: WeappLoginDto) {
    return this.authService.weappLogin(dto)
  }
}
