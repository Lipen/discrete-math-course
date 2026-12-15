/* Boolean functions lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import BooleanFunctionsApp from "../labs/boolean-functions/BooleanFunctionsApp.svelte";

const target = must<HTMLElement>("#boolean-functions-app");
mount(BooleanFunctionsApp, { target });
