import { runEvaluation } from "../services/runner.service";

async function main() {
  const summary = await runEvaluation("zero_shot", 3);

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error("Runner test failed");
  console.error(error);
  process.exit(1);
});