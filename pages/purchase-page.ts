import { Page } from '@playwright/test';

export interface PassengerDetails {
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  cardType: string;
  creditCardNumber: string;
  creditCardMonth: string;
  creditCardYear: string;
}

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
  }

  async purchaseFlight(): Promise<void> {
    await this.page.getByRole('button', { name: 'Purchase Flight' }).click();
  }
}
