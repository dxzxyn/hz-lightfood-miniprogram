import { Injectable, OnModuleInit } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as Minio from 'minio'
import { extname } from 'path'

@Injectable()
export class UploadService implements OnModuleInit {
  private client: Minio.Client
  private bucketName: string

  constructor(private config: ConfigService) {
    const publicUrl = this.config.get<string>('MINIO_PUBLIC_URL')
    console.log('[UploadService] MINIO_PUBLIC_URL =', publicUrl)
    this.client = new Minio.Client({
      endPoint: this.config.get<string>('MINIO_ENDPOINT') || 'localhost',
      port: Number(this.config.get<string>('MINIO_PORT') || 9002),
      useSSL: this.config.get<string>('MINIO_USE_SSL') === 'true',
      accessKey: this.config.get<string>('MINIO_ACCESS_KEY') || 'minioadmin',
      secretKey: this.config.get<string>('MINIO_SECRET_KEY') || 'minioadmin123',
    })
    this.bucketName = this.config.get<string>('MINIO_BUCKET_NAME') || this.config.get<string>('MINIO_BUCKET') || 'lightfood'
  }

  async onModuleInit() {
    const exists = await this.client.bucketExists(this.bucketName).catch(() => false)
    if (!exists) {
      await this.client.makeBucket(this.bucketName, 'us-east-1')
      // 设置 bucket 公开可读，方便小程序直接访问图片 URL
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucketName}/*`],
          },
        ],
      }
      await this.client.setBucketPolicy(this.bucketName, JSON.stringify(policy))
    }
  }

  async uploadFile(file: Express.Multer.File, prefix = 'food-logs'): Promise<string> {
    const ext = extname(file.originalname) || '.png'
    const key = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`
    await this.client.putObject(this.bucketName, key, file.buffer, file.size, {
      'Content-Type': file.mimetype,
    })
    return `${this.config.get<string>('MINIO_PUBLIC_URL') || `http://localhost:${this.config.get<string>('MINIO_PORT') || 9002}`}/${this.bucketName}/${key}`
  }

  async uploadFiles(files: Express.Multer.File[], prefix?: string): Promise<string[]> {
    return Promise.all(files.map((file) => this.uploadFile(file, prefix)))
  }
}
