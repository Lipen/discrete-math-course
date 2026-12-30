/* Entry for the shared site bar and Mathwright element. Runs before the page bundle. */

import "@mathwright/wasm/element";
import { catalog } from "../catalog";
import { mountSiteBar } from "../core/site";

mountSiteBar(catalog);
