# BlazeDemo Flight Booking Automation

A TypeScript and Playwright Test framework for automating the BlazeDemo flight-booking scenario from the Dyad Technologies assessment. The test searches Boston to London, selects the cheapest available flight dynamically, completes a demo booking, and validates the confirmation.

## What the framework covers

- Page Object Model (POM) separation between browser interactions and test assertions.
- Dynamic extraction and price comparison of available flights.
- Faker-generated passenger data for each test run.
- Allure steps, metadata, attachments, and HTML reporting.
- Screenshots and traces retained when tests fail.
- Manually triggered GitHub Actions execution for controlled test runs.

## Tools and prerequisites

| Tool/package | Purpose |
| --- | --- |
| Node.js 22.13+ (or 20.19+) and npm 10+ | Runtime and dependency management |
| `@playwright/test` | Browser automation, assertions, and test runner |
| `typescript` and `@types/node` | TypeScript compilation and Node.js types |
| `@faker-js/faker` | Fresh fictional passenger data |
| `allure-playwright` | Playwright reporter that writes Allure results |
| `allure-js-commons` | Allure steps, labels, parameters, and attachments |
| `allure-commandline` | Generates and serves the HTML report |
| `dotenv` | Loads local environment settings from `.env` |
| Java 17+ | Required by Allure Commandline |

Playwright Chromium is required. Install it through the commands below; CI installs its Linux system dependencies as well.

## Local setup

From the repository root, run:

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env
```

For macOS/Linux Bash:

```bash
npm ci
npx playwright install chromium
cp .env.example .env
```

Set `BASE_URL` in `.env` to the BlazeDemo base URL. `.env.example` contains the variable name and a non-secret example value. The framework fails fast when `BASE_URL` is missing or blank.

Run the test and type-check:

```powershell
npm run typecheck
npm test
```

Optional Playwright modes:

```powershell
npm run test:headed
npm run test:debug
```

## Framework structure

```text
config/
  environment.ts             Loads and validates BASE_URL
pages/
  home-page.ts               Opens BlazeDemo and searches for flights
  flight-results-page.ts     Reads visible/submitted flight data and route, captures purchase POST fields
  purchase-page.ts           Reads reservation summary/form values and submits purchase details
  confirmation-page.ts       Reads raw booking confirmation values
test-data/
  passenger-data.ts          Creates per-run Faker passenger data
tests/
  flight-booking.spec.ts     End-to-end steps, soft assertions, and Allure evidence
utils/
  flight-pricing.ts          Finds the lowest-priced flight
  card.ts                    Validates and masks card-number strings
  logger.ts                  Provides structured test logging
  money.ts                   Parses money/currency and converts amounts to cents
.github/workflows/
  playwright.yml             GitHub Actions test workflow
playwright.config.ts         Browser, reporter, retries, and failure artifacts
tsconfig.json                TypeScript compiler settings
package.json                 Commands and development dependencies
```

### Page Object Model

Each page class owns the locators, interactions, and data extraction for one page. `FlightResultsPage` reads the displayed flight details and hidden form values, captures the searched route, and records the purchase request fields. `PurchasePage` reads the reservation summary, enters and reads passenger/payment fields, and captures submitted field names. `ConfirmationPage` reads the raw values from the confirmation table. The test coordinates the journey and owns all assertions; page objects do not assert.

Locators use Playwright's auto-waiting behavior. The framework does not use fixed sleeps.

### Validation strategy

The test uses `expect.soft()` for workflow and assessment validations so one product mismatch does not prevent later steps, evidence capture, or reporting. Three page-load gates remain hard assertions because the following steps require the expected page:

- Results page: expected `reserve.php` URL and Boston-to-London heading.
- Purchase page: expected `purchase.php` URL.
- Confirmation page: expected `confirmation.php` URL and thank-you heading.

The final **Fail the test if any soft assertion failed** step reads `testInfo.errors`, logs every soft-assertion failure, and performs a hard assertion that the error list is empty. Thus the test completes the flow and captures its evidence, but the Playwright test still fails if any soft assertion failed.

| Workflow step | Assertions and evidence |
| --- | --- |
| Steps 1–4: Open and search | Open BlazeDemo and search Boston to London. |
| Step 5: Results | Hard-check the results URL and heading; soft-check the submitted route and that at least one flight is available. |
| Step 6: Flight details | Soft-check each flight's airline, visible flight number, submitted flight number, currency, positive fare, and displayed-versus-submitted fare. |
| Step 7: Cheapest flight | Soft-check that the selected fare is the lowest submitted fare and that no other flight is cheaper. |
| Step 8: Flight evidence | Log and attach `available-flights.json`. |
| Step 9: Select and reserve | Hard-check the purchase URL; soft-check the submitted flight data and purchase-page airline, flight number, price, and total calculation. |
| Step 10: Passenger/payment form | Enter all fields, including **Name on Card**, and soft-check the values read back from the form. |
| Step 11: Submit purchase | Soft-check that all required passenger and payment fields were posted. |
| Step 12: Confirmation page | Hard-check the confirmation URL and heading. |
| Step 13: Confirmation evidence | Capture and attach `booking-confirmation.json`; soft-check that the card number is masked and ends in the entered four digits. |
| Step 14: Booking ID | Soft-check that the booking ID is numeric. |
| Step 15: Amount and fare trail | Attach `fare-trail.json`; soft-check the amount format, positive amount, matching currency, and amount equality. |
| Final aggregation | Log all accumulated soft failures and fail the test if any exist. |

### Currency handling

The results page displays fares with `$`, the confirmation page uses an ISO currency code such as `USD`, and the purchase page displays numbers without a currency marker. `parseCurrencyAmount()` normalizes `$` to `USD`, reads ISO codes directly, and uses `USD` as the purchase-page default. Comparisons use integer cents via `toCents()` to avoid floating-point rounding errors. No exchange-rate conversion is performed; the values are treated as US dollars.

### Known BlazeDemo defect

The selected fare (for example, Aer Lingus flight 9696 at **$200.98**) is correctly submitted to `purchase.php`. However, the live purchase page always displays **TLV → SFO**, **United UA954**, **Price 400**, and **Total 914.76**, regardless of the selected flight. Its purchase form posts to the absolute `https://blazedemo.com/confirmation.php` URL and does not submit flight or price fields. The confirmation page then consistently returns **555 USD**, card `xxxxxxxxxxxx1111`, and expiration `11/2018`.

The live-site run is therefore expected to record soft failures for the purchase-page airline, flight number, and price, plus Validation 4 for the confirmation amount. In the verified run, all other checks pass and workflow steps continue. The final aggregation step fails the Playwright test and lists the recorded soft failures. `fare-trail.json` is attached before aggregation and shows where the selected fare is lost.

### Dynamic test data with Faker

`createPassengerData()` in `test-data/passenger-data.ts` generates a new fictitious passenger name, address, city, state, ZIP code, and future card expiration date for each test execution. This prevents the test from relying on a static passenger profile.

The card type and four-digit dummy card value are intentionally fixed for BlazeDemo's demo form. The test does not use or generate real payment information. `utils/card.ts` checks and masks the card value before it is logged or attached.

### Assumptions

- The results-page `$` symbol and unmarked purchase-page amounts represent USD.
- BlazeDemo returns the same five flight rows for every searched route.
- The purchase form posts directly to the absolute `https://blazedemo.com/confirmation.php` URL; `BASE_URL` controls the entry page only.
- BlazeDemo does not validate the passenger/payment form fields.
- The credit-card value is the four-digit demo value `1111`, not a real card number.

## Allure reports

### Generate and view a report locally

After running the test, generate the HTML report and start the local report server:

```powershell
npm run allure:generate
npm run allure:open
```

The generated report is in `allure-report/`; raw results are in `allure-results/`. Java 17+ must be installed and available on `PATH`.

### View an Allure report downloaded from GitHub Actions

The workflow uploads an artifact named `playwright-allure-results`, containing the generated report, raw results, and Playwright failure artifacts.

1. Open the repository's **Actions** tab and select the completed **Playwright Tests** workflow run.
2. Download `playwright-allure-results` from the run's **Artifacts** section. GitHub downloads it as a ZIP file.
3. Open PowerShell in the cloned project root (the folder containing `package.json`). Extract the ZIP and open the generated report:

   ```powershell
   Expand-Archive -LiteralPath "$HOME\Downloads\playwright-allure-results.zip" -DestinationPath ".\downloaded-ci-artifacts" -Force
   npm ci
   npx allure open ".\downloaded-ci-artifacts\allure-report"
   ```

   Change the ZIP path if your browser saved it somewhere else. Run `npm ci` once if the project dependencies are not installed. Java 17+ must be available on `PATH`. `npx allure open` starts a local report server and opens the report in your browser; keep the terminal open while viewing it, then press `Ctrl+C` to stop the server.

If the ZIP contains only `allure-results` and no generated `allure-report` folder, generate the report from those extracted raw results:

```powershell
npx allure generate `
  ".\downloaded-ci-artifacts\allure-results" `
  --clean `
  -o ".\downloaded-ci-artifacts\allure-report"
npx allure open ".\downloaded-ci-artifacts\allure-report"
```

The `test-results/` directory in the same artifact contains failure screenshots and traces. To inspect a trace:

```powershell
npx playwright show-trace ".\downloaded-ci-artifacts\test-results\<trace-file>.zip"
```

Replace `<trace-file>.zip` with the trace filename present in the extracted folder.

## GitHub Actions / CI execution

The workflow at `.github/workflows/playwright.yml` uses only the `workflow_dispatch` trigger; it does not run automatically on push or pull request:

- To start a run manually, open the repository's **Actions** tab, select **Playwright Tests**, and choose **Run workflow**.

The job runs on Ubuntu, has a 15-minute timeout, and cancels an older run when a newer run for the same workflow/ref starts. It performs these steps:

1. Checks out the repository with read-only `contents` permission.
2. Sets up Node.js 22 and Java 17.
3. Installs the locked npm dependencies with `npm ci`.
4. Installs Chromium and its Linux dependencies.
5. Runs `npm run typecheck` and `npm test`.
6. Generates the Allure HTML report when results exist.
7. Uploads Allure results/report and Playwright failure artifacts, including when a test fails; artifacts are retained for 14 days.

If a test fails, `npm test` fails the workflow. The Allure generation and artifact-upload steps use `if: always()`, so the report, screenshots, and traces are still uploaded for diagnosis.

### Configure the CI URL

Add a repository Actions secret named `BASE_URL`:

1. Open **Settings → Secrets and variables → Actions**.
2. Select **New repository secret**.
3. Set the name to `BASE_URL` and the value to the target base URL.

The workflow injects this secret as an environment variable. It is not written to the repository or included as an Allure parameter.

## Security and test-data handling

- Keep local `.env` files out of Git. `.gitignore` excludes `.env`; only the safe `.env.example` template should be committed.
- Store CI configuration in GitHub Actions secrets and never print secret values in logs, attachments, or test output.
- Use only Faker-generated fictional passenger data and the demo card value. Never use real personal or payment information in this test.
- Confirmation card details are masked before logging and reporting. Review any new Allure attachment or logger field before adding it to ensure it does not expose sensitive values.
- The GitHub Actions workflow grants only `contents: read` permission to its token.
- Treat downloaded CI artifacts as internal test output and share them only with people authorized to access the repository.

## Troubleshooting

- **Missing browser executable:** run `npx playwright install chromium`.
- **Allure cannot start or generate a report:** verify Java 17+ is installed and available on `PATH`.
- **`BASE_URL` is missing:** create `.env` locally from `.env.example`, or configure the `BASE_URL` repository secret for Actions.
- **Inspect a failed run:** download the workflow artifact and open the trace with `npx playwright show-trace <trace-file>`.
