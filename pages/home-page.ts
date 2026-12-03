import { Page } from '@playwright/test';

export class HomePage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  async searchFlights(departureCity: string, destinationCity: string): Promise<void> {
    await this.page.locator('select[name="fromPort"]').selectOption({ label: departureCity });
    await this.page.locator('select[name="toPort"]').selectOption({ label: destinationCity });
    await this.page.getByRole('button', { name: 'Find Flights' }).click();
  }
}
