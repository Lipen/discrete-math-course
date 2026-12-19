/* Inclusion-exclusion lab: mount the bad-events workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import InclusionExclusionApp from "../labs/inclusion-exclusion/InclusionExclusionApp.svelte";

const target = must<HTMLElement>("#inclusion-exclusion-app");
mount(InclusionExclusionApp, { target });
