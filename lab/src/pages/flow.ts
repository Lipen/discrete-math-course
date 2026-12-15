/* Max-flow / min-cut lab: mount the production Svelte workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
import FlowApp from "../labs/flow/FlowApp.svelte";

const target = must<HTMLElement>("#flow-app");
mount(FlowApp, { target });
