import type { Page } from '@playwright/test';

export interface BookingConfirmation {
  bookingId: string;
  status: string;
  amount: string;
  cardNumber: string;
  expiration: string;
  authCode: string;
  date: string;
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}

  async getBookingConfirmation(): Promise<BookingConfirmation> {
    const rows = this.page.locator('table').first().locator('tbody tr');
    const values = new Map<string, string>();

    for (let index = 0; index < await rows.count(); index += 1) {
      const cells = await rows.nth(index).locator('td').allInnerTexts();
      if (cells.length >= 2) {
        values.set(cells[0].trim().toLowerCase(), cells[1].trim());
      }
    }

    const readValue = (label: string): string => {
      const value = values.get(label);
      if (value === undefined) {
        throw new Error(`Booking confirmation is missing "${label}"`);
      }
      return value;
    };

    return {
      bookingId: readValue('id'),
      status: readValue('status'),
      amount: readValue('amount'),
      cardNumber: readValue('card number'),
      expiration: readValue('expiration').replace(/\s+/g, ''),
      authCode: readValue('auth code'),
      date: readValue('date'),
    };
  }
}
