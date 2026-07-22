import { Injectable, HttpException, HttpStatus } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { HttpService } from '@nestjs/axios'
import { firstValueFrom } from 'rxjs'
import { PrismaService } from '../prisma/prisma.service'
import { WeappLoginDto } from './dto/weapp-login.dto'
import * as crypto from 'crypto'

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly http: HttpService,
    private readonly prisma: PrismaService,
  ) {}

  async weappLogin(dto: WeappLoginDto) {
    const appid = this.config.get<string>('WECHAT_APPID')
    const secret = this.config.get<string>('WECHAT_SECRET')

    let openid: string

    // 如果未配置真实的小程序密钥，则进入开发模拟模式
    if (!appid || appid.startsWith('your-') || !secret || secret.startsWith('your-')) {
      openid = this.mockOpenid(dto.code)
    } else {
      const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}&secret=${secret}&js_code=${dto.code}&grant_type=authorization_code`
      const { data } = await firstValueFrom(this.http.get<WechatSessionResponse>(url))

      if (data.errcode && data.errcode !== 0) {
        throw new HttpException(
          `微信登录失败：${data.errmsg || data.errcode}`,
          HttpStatus.BAD_REQUEST,
        )
      }

      if (!data.openid) {
        throw new HttpException('微信登录未返回 openid', HttpStatus.BAD_REQUEST)
      }

      openid = data.openid
    }

    // 根据 openid 查找或创建用户
    let user = await this.prisma.user.findUnique({ where: { openid } })

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          openid,
          nickname: dto.nickname || null,
          avatar: dto.avatar || null,
        },
      })
    } else if (dto.nickname || dto.avatar) {
      // 仅在有新信息时更新
      const updateData: Partial<{ nickname: string; avatar: string }> = {}
      if (dto.nickname) updateData.nickname = dto.nickname
      if (dto.avatar) updateData.avatar = dto.avatar
      if (Object.keys(updateData).length > 0) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: updateData,
        })
      }
    }

    // 检查并解锁可能的新成就（例如设置过目标）
    // 这里暂不自动设置目标，避免影响用户自主选择

    return {
      user,
      token: null, // 暂不签发 JWT，后续可按需接入
      isNewUser: !user.updatedAt || user.createdAt.getTime() === user.updatedAt.getTime(),
    }
  }

  private mockOpenid(code: string): string {
    const hash = crypto.createHash('md5').update(code).digest('hex')
    return `mock_openid_${hash.substring(0, 16)}`
  }
}

interface WechatSessionResponse {
  openid?: string
  session_key?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}
