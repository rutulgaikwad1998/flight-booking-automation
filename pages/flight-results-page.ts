import type { Locator, Page } from '@playwright/test';
import { parseCurrencyAmount, parseMoney } from '../utils/money';

export interface FlightOption {
  rowIndex: number;
  flightNumber: string;
  airline: string;
  departureTime: string;
  arrivalTime: string;
  displayedPrice: string;
  price: number;
  currency: string;
  submittedFlightNumber: string;
  submittedPrice: number;
}

export interface SearchedRoute {
  fromPort: string;
  toPort: string;
}

export interface SubmittedFlight {
  flightNumber: string | null;
  airline: string | null;
  price: number | null;
  fromPort: string | null;
  toPort: string | null;
}

export class FlightResultsPage {
  private readonly flightRows: Locator;

  constructor(private readonly page: Page) {
    this.flightRows = page.locator('table tbody tr');
  }

  async getFlightOptions(): Promise<FlightOption[]> {
    const flights: FlightOption[] = [];
    const rowCount = await this.flightRows.count();

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const row = this.flightRows.nth(rowIndex);
      const cells = row.locator('td');
      if (await cells.count() < 6) {
        throw new Error(`Flight result row ${rowIndex + 1} does not contain all expected details`);
      }

      const displayedPrice = (await cells.nth(5).innerText()).trim();
      const { amount, currency } = parseCurrencyAmount(displayedPrice);
      const submittedFlightNumber = await row.locator('input[name="flight"]').getAttribute('value');
      const submittedPrice = await row.locator('input[name="price"]').getAttribute('value');
      if (submittedFlightNumber === null || submittedPrice === null) {
        throw new Error(`Flight result row ${rowIndex + 1} is missing its submitted flight data`);
      }

      flights.push({
        rowIndex,
        flightNumber: (await cells.nth(1).innerText()).trim(),
        airline: (await cells.nth(2).innerText()).trim(),
        departureTime: (await cells.nth(3).innerText()).trim(),
        arrivalTime: (await cells.nth(4).innerText()).trim(),
        displayedPrice,
        price: amount,
        currency,
        submittedFlightNumber,
        submittedPrice: parseMoney(submittedPrice),
      });
    }

    return flights;
  }

  async getSearchedRoute(): Promise<SearchedRoute> {
    const fromPort = await this.page
      .locator('div.container > input[name="fromPort"]')
      .first()
      .getAttribute('value');
    const toPort = await this.page
      .locator('div.container > input[name="toPort"]')
      .first()
      .getAttribute('value');
    if (fromPort === null || toPort === null) {
      throw new Error('Flight results do not contain the searched route');
    }
    return { fromPort, toPort };
  }

  async selectFlight(rowIndex: number): Promise<SubmittedFlight> {
    const purchaseRequest = this.page.waitForRequest(
      (request) => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/purchase.php'),
    );
    await this.flightRows.nth(rowIndex).getByRole('button', { name: 'Choose This Flight' }).click();
    const formData = new URLSearchParams((await purchaseRequest).postData() ?? '');
    const price = formData.get('price');

    return {
      flightNumber: formData.get('flight'),
      airline: formData.get('airline'),
      price: price === null ? null : Number(price),
      fromPort: formData.get('fromPort'),
      toPort: formData.get('toPort'),
    };
  }
}
