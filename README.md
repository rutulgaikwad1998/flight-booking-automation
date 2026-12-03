# BlazeDemo Flight Booking Automation

A TypeScript, Playwright Test, and Page Object Model (POM) framework for the Dyad Technologies Scenario 4 assessment. It searches Boston to London, dynamically selects the cheapest listed flight, completes a demo booking, and checks its confirmation.

## Technology and prerequisites

- Node.js 18 or newer and npm
- Java 11 or newer (required by the Allure Commandline report generator)
- Chromium installed through Playwright
- TypeScript, Playwright Test, Faker, `allure-playwright`, and Allure Commandline

## Installation

```powershell
npm install
npx playwright install chromium
```

Create a local `.env` from the tracked example and set the target base URL:

```powershell
Copy-Item .env.example .env
```

Edit `.env` to set `BASE_URL`. The local `.env` is ignored by Git; `.env.example` documents the variable without containing secrets. The framework fails fast if `BASE_URL` is missing or blank.

### GitHub Actions

The workflow in `.github/workflows/playwright.yml` reads `BASE_URL` from the repository Actions secret. Add a repository secret named `BASE_URL` under **Settings → Secrets and variables → Actions**. The workflow never writes the secret value into the repository. The test job requires this secret; it intentionally does not fall back to a public URL if the secret is unavailable.

The workflow installs dependencies and Chromium, type-checks, runs the test, generates an Allure report, and uploads reports and failure artifacts.

## Run and report

```powershell
npm test
npm run test:headed
npm run test:debug
npm run typecheck
```

Allure is the primary test report. After a test run, generate and open the HTML report:

```powershell
npm run allure:generate
npm run allure:open
```

The report is generated in `allure-report/` from raw results in `allure-results/`. Failure screenshots and traces are also retained in `test-results/`. Playwright attaches workflow details and confirmation data to the test report.

## Framework architecture

```text
config/       Environment settings, including the configurable base URL
pages/        Home/search, flight results, purchase, and confirmation page objects
test-data/    Faker-generated passenger details and safe demo payment data
tests/        End-to-end workflow, reporting steps, and assertions
utils/        Structured logger, currency parser, and cheapest-flight helper
```

`playwright.config.ts` configures Chromium, headless execution, retries in CI, Allure reporting, and screenshot/trace artifacts on failure. Page objects contain page interactions and extraction; the test orchestrates the workflow and owns its assertions. Locators use Playwright auto-waiting; no fixed sleeps are used.

## Scenario and validations

The test searches Boston to London, verifies and extracts all available airline/flight-number/price details, calculates the minimum price from the live results, and selects that row. It enters dummy passenger/payment information, submits the booking, then captures the booking ID, amount, and masked card number.

The test contains assertions for:

1. At least one flight is available.
2. The calculated cheapest flight equals the minimum displayed price.
3. The confirmation contains a generated booking ID.
4. The confirmed amount is a valid positive currency amount. The fare comparison is captured in Allure, but strict equality is not asserted because the live site returns inconsistent amounts.

Available flights and the cheapest option, plus confirmation details, are attached as JSON. Structured logs include timestamps and workflow data. Passenger names, addresses, cities, states, ZIP codes, and future card expiration dates are generated with Faker for each run. The demo uses only a four-digit dummy card value; confirmation output is masked, and all generated passenger values are fictitious test data.

Passenger data in `test-data/passenger-data.ts` is dummy demo data only. Never substitute real personal or payment information.

## Known BlazeDemo limitation and amount validation

The live site currently returns inconsistent price data across the booking flow. During verification, the results page showed a cheapest fare of `$200.98`, the purchase page displayed a different fare (`$400`), and the confirmation showed `$555 USD`. Since these values do not match, the live site cannot satisfy the assessment's strict fare-equality check. Per the agreed adaptation, the test verifies the confirmation amount is a valid positive currency amount, records whether it matches the selected fare, and logs/attaches any discrepancy rather than using a hardcoded expected total. This is a documented deviation from the PDF's amount-equality criterion.

## Troubleshooting

- If browser startup reports a missing executable, run `npx playwright install chromium`.
- If Allure cannot generate a report, verify that Java 11+ is available on `PATH`.
- To inspect a failed trace, run `npx playwright show-trace <trace-file>` using the trace path in `test-results/`.
