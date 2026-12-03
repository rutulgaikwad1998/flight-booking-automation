import { Page } from '@playwright/test';
import { parseMoney } from '../utils/money';

export interface FlightOption {
  rowIndex: number;
  flightNumber: string;
  airline: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
}

export class FlightResultsPage {
  constructor(private readonly page: Page) {}

  async getFlightOptions(): Promise<FlightOption[]> {
    const rows = this.page.locator('table tbody tr');
    const flights: FlightOption[] = [];

    for (let rowIndex = 0; rowIndex < await rows.count(); rowIndex += 1) {
      const cells = rows.nth(rowIndex).locator('td');
      if (await cells.count() < 6) {
        throw new Error(`Flight result row ${rowIndex + 1} does not contain all expected details`);
      }

      flights.push({
        rowIndex,
        flightNumber: (await cells.nth(1).innerText()).trim(),
        airline: (await cells.nth(2).innerText()).trim(),
        departureTime: (await cells.nth(3).innerText()).trim(),
        arrivalTime: (await cells.nth(4).innerText()).trim(),
        price: parseMoney(await cells.nth(5).innerText()),
      });
    }

    return flights;
  }

  async getDisplayedPrices(): Promise<number[]> {
    const priceCells = this.page.locator('table tbody tr td:nth-of-type(6)');
    return (await priceCells.allInnerTexts()).map(parseMoney);
  }

  async selectFlight(rowIndex: number): Promise<void> {
    const row = this.page.locator('table tbody tr').nth(rowIndex);
    await row.getByRole('button', { name: 'Choose This Flight' }).click();
  }
}
