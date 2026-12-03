import { Page } from '@playwright/test';

export interface BookingConfirmation {
  bookingId: string;
  amount: string;
  cardNumber: string;
}

function maskCardNumber(value: string): string {
  if (/^(?:x+|\*+)\d{4}$/i.test(value)) {
    return value;
  }

  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) {
    throw new Error('Booking confirmation contains an invalid card number');
  }

  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export class ConfirmationPage {
  constructor(private readonly page: Page) {}

  async getBookingConfirmation(): Promise<BookingConfirmation> {
    const table = this.page.locator('table').first();
    const rows = table.locator('tbody tr');
    const confirmation = new Map<string, string>();

    for (let index = 0; index < await rows.count(); index += 1) {
      const cells = await rows.nth(index).locator('td').allInnerTexts();
      if (cells.length >= 2) {
        confirmation.set(cells[0].trim().toLowerCase(), cells[1].trim());
      }
    }

    const bookingId = confirmation.get('id') ?? confirmation.get('booking id');
    const amount = confirmation.get('amount');
    const cardNumber = confirmation.get('card number');

    if (!bookingId || amount === undefined || cardNumber === undefined) {
      throw new Error('Booking confirmation is missing the ID, amount, or card number');
    }

    return { bookingId, amount, cardNumber: maskCardNumber(cardNumber) };
  }
}
