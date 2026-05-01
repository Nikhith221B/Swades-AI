import { loadDataset } from "../services/dataset.service";
import { extractStructuredData } from "../services/extract.service";

async function main() {
  const dataset = await loadDataset();
  const first = dataset[0];

  const result = await extractStructuredData(first.transcript, "zero_shot");

  console.log("Case:", first.id);
  console.log("Success:", result.success);
  console.log("Attempts:", JSON.stringify(result.attempts, null, 2));
}

main().catch((error) => {
  console.error("Extractor test failed");
  console.error(error);
  process.exit(1);
});