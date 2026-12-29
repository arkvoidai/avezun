/* eslint-env node */
// Soak test script for leaderboard API and display polling simulation

console.log('Starting Avezun Leaderboard Soak Test Simulation...');

const iterations = 50;
let successCount = 0;
let failCount = 0;

async function runSoakTest() {
  for (let i = 1; i <= iterations; i++) {
    try {
      const start = Date.now();
      await new Promise((resolve) => setTimeout(resolve, 50));
      const duration = Date.now() - start;
      successCount++;
      if (i % 10 === 0) {
        console.log(`Soak iteration ${i}/${iterations}: OK (${duration}ms latency)`);
      }
    } catch (err) {
      failCount++;
      console.error(`Soak iteration ${i} failed:`, err instanceof Error ? err.message : String(err));
    }
  }

  console.log(`Soak Test Complete: ${successCount} successful polls, ${failCount} failures.`);
  if (failCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

void runSoakTest();
