import { loadDataset } from "../services/dataset.service";

async function main() {
  const dataset = await loadDataset();

  console.log(`Loaded ${dataset.length} cases`);

  if (dataset.length > 0) {
    console.log("First case ID:", dataset[0].id);
    console.log("Transcript preview:", dataset[0].transcript.slice(0, 120));
    console.log("Gold preview:", JSON.stringify(dataset[0].gold, null, 2).slice(0, 300));
  }
}

main().catch((error) => {
  console.error("Failed to load dataset");
  console.error(error);
  process.exit(1);
});