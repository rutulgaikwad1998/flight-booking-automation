import { Page } from '@playwright/test';
import type { PassengerDetails } from '../test-data/passenger-data';

export class PurchasePage {
  constructor(private readonly page: Page) {}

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

  async purchaseFlight(): Promise<void> {
    await this.page.getByRole('button', { name: 'Purchase Flight' }).click();
  }
}
