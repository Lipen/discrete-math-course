/* NP encodings lab: Svelte app mount. */

import { mount } from "svelte";
import { must } from "../core/dom";
import EncodingsApp from "../labs/encodings/EncodingsApp.svelte";

const target = must<HTMLElement>("#encodings-app");
mount(EncodingsApp, { target });
