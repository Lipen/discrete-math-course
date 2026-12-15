/* Relations lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import RelationsApp from "../labs/relations/RelationsApp.svelte";

const target = must<HTMLElement>("#relations-app");
mount(RelationsApp, { target });
