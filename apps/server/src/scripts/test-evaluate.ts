import { loadDataset } from "../services/dataset.service";
import { evaluateCase } from "../services/evaluate.service";

async function main() {
  const dataset = await loadDataset();
  const first = dataset[0];

  const result = evaluateCase(first.transcript, first.gold as any, first.gold as any);

  console.log("Case:", first.id);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error("Evaluate test failed");
  console.error(error);
  process.exit(1);
});