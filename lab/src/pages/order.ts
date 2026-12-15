/* Order lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import OrderApp from "../labs/order/OrderApp.svelte";

const target = must<HTMLElement>("#order-app");
mount(OrderApp, { target });
