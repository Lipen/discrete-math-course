/* Semantics lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import SemanticsApp from "../labs/semantics/SemanticsApp.svelte";

const target = must<HTMLElement>("#semantics-app");
mount(SemanticsApp, { target });
