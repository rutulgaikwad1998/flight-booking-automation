import type { Page } from '@playwright/test';
import type { PassengerDetails } from '../test-data/passenger-data';

export interface ReservationSummary {
  heading: string;
  airline: string;
  flightNumber: string;
  price: string;
  feesAndTaxes: string;
  totalCost: string;
}

export class PurchasePage {
  constructor(private readonly page: Page) {}

  async getReservationSummary(): Promise<ReservationSummary> {
    return {
      heading: (await this.page.locator('h2').first().innerText()).trim(),
      airline: await this.readSummaryValue('Airline'),
      flightNumber: await this.readSummaryValue('Flight Number'),
      price: await this.readSummaryValue('Price'),
      feesAndTaxes: await this.readSummaryValue('Arbitrary Fees and Taxes'),
      totalCost: await this.readSummaryValue('Total Cost'),
    };
  }

  async enterPassengerDetails(details: PassengerDetails): Promise<void> {
    await this.page.locator('#inputName').fill(details.name);
    await this.page.locator('#address').fill(details.address);
    await this.page.locator('#city').fill(details.city);
    await this.page.locator('#state').fill(details.state);
    await this.page.locator('#zipCode').fill(details.zipCode);
    await this.page.locator('#cardType').selectOption(details.cardType);
    await this.page.locator('#creditCardNumber').fill(details.creditCardNumber);
    await this.page.locator('#creditCardMonth').fill(details.creditCardMonth);
    await this.page.locator('#creditCardYear').fill(details.creditCardYear);
    await this.page.locator('#nameOnCard').fill(details.nameOnCard);
  }

  async getEnteredDetails(): Promise<PassengerDetails> {
    return {
      name: await this.page.locator('#inputName').inputValue(),
      nameOnCard: await this.page.locator('#nameOnCard').inputValue(),
      address: await this.page.locator('#address').inputValue(),
      city: await this.page.locator('#city').inputValue(),
      state: await this.page.locator('#state').inputValue(),
      zipCode: await this.page.locator('#zipCode').inputValue(),
      cardType: await this.page.locator('#cardType').inputValue(),
      creditCardNumber: await this.page.locator('#creditCardNumber').inputValue(),
      creditCardMonth: await this.page.locator('#creditCardMonth').inputValue(),
      creditCardYear: await this.page.locator('#creditCardYear').inputValue(),
    };
  }

  async purchaseFlight(): Promise<string[]> {
    const confirmationRequest = this.page.waitForRequest(
      (request) =>
        request.method() === 'POST' &&
        new URL(request.url()).pathname.endsWith('/confirmation.php'),
    );
    await this.page.getByRole('button', { name: 'Purchase Flight' }).click();
    return [...new URLSearchParams((await confirmationRequest).postData() ?? '').keys()];
  }

  private async readSummaryValue(label: string): Promise<string> {
    const text = await this.page
      .locator('p')
      .filter({ hasText: new RegExp(`^${label}:`) })
      .innerText();
    return text.slice(text.indexOf(':') + 1).trim();
  }
}
