import { type EmailPayloadByType, EmailType } from '../domain/email'
import type { EmailRepository } from '../interfaces/EmailRepository'
import { InsuranceReminderEmail } from '../templates/InsuranceReminderEmail'
import { MaintenanceReminderEmail } from '../templates/MaintenanceReminderEmail'
import { NotificationEmailVerificationEmail } from '../templates/NotificationEmailVerificationEmail'
import { UserQuitEmail } from '../templates/UserQuitEmail'
import { WelcomeEmail } from '../templates/WelcomeEmail'

export class EmailService {
  constructor(private readonly emailRepository: EmailRepository) {}

  async sendByType<T extends EmailType>(
    type: T,
    payload: EmailPayloadByType[T]
  ): Promise<void> {
    if (type === EmailType.WELCOME) {
      const message = new WelcomeEmail(
        payload as EmailPayloadByType['WELCOME']
      ).build()
      await this.emailRepository.send(message)
      return
    }

    if (type === EmailType.NOTIFICATION_EMAIL_VERIFICATION) {
      const message = new NotificationEmailVerificationEmail(
        payload as EmailPayloadByType['NOTIFICATION_EMAIL_VERIFICATION']
      ).build()
      await this.emailRepository.send(message)
      return
    }

    if (type === EmailType.USER_QUIT) {
      const message = new UserQuitEmail(
        payload as EmailPayloadByType['USER_QUIT']
      ).build()
      await this.emailRepository.send(message)
      return
    }

    if (type === EmailType.MAINTENANCE_REMINDER) {
      const message = new MaintenanceReminderEmail(
        payload as EmailPayloadByType['MAINTENANCE_REMINDER']
      ).build()
      await this.emailRepository.send(message)
      return
    }

    if (type === EmailType.INSURANCE_REMINDER) {
      const message = new InsuranceReminderEmail(
        payload as EmailPayloadByType['INSURANCE_REMINDER']
      ).build()
      await this.emailRepository.send(message)
      return
    }

    const exhaustiveCheck: never = type
    throw new Error(`Unsupported email type: ${exhaustiveCheck}`)
  }
}
