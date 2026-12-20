import preset from "@arrakit/eslint-config";
import adapters from "./arrakit.adapters.json" with { type: "json" };
export default preset("apps/web/src", adapters);
