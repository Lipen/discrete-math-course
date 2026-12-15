/* Functions lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import FunctionsApp from "../labs/functions/FunctionsApp.svelte";

const target = must<HTMLElement>("#functions-app");
mount(FunctionsApp, { target });
