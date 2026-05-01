import { loadDataset } from "../services/dataset.service";
import { loadExtractionSchema, validateExtraction } from "../services/schema.service";

async function main() {
  const schema = await loadExtractionSchema();
  console.log("Schema loaded:", typeof schema === "object");

  const dataset = await loadDataset();
  const firstGold = dataset[0]?.gold;

  const result = await validateExtraction(firstGold);

  if (result.ok) {
    console.log("First gold file is schema-valid");
  } else {
    console.log("First gold file is invalid");
    console.log(result.errors);
  }
}

main().catch((error) => {
  console.error("Schema test failed");
  console.error(error);
  process.exit(1);
});