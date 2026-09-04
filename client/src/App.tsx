import { QueryClientProvider } from "@tanstack/react-query";
import { Route, Switch } from "wouter";
import { queryClient } from "./lib/queryClient";
import DataImportCenter from "./pages/DataImportCenter";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Switch>
        <Route path="/" component={DataImportCenter} />
        <Route component={DataImportCenter} />
      </Switch>
    </QueryClientProvider>
  );
}
