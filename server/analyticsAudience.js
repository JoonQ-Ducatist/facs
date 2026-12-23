export const EXTERNAL_ANALYTICS_POLICY = 'external-classified-v2';

// A missing or unregistered dimension deliberately cannot match the filter.
export function externalEventFilter(events) {
  return { andGroup: { expressions: [
    { filter: { fieldName: 'eventName', inListFilter: { values: events } } },
    { filter: { fieldName: 'customEvent:facs_audience', stringFilter: { matchType: 'EXACT', value: 'external', caseSensitive: true } } },
  ] } };
}

export function externalFunnelEvent(name) {
  return { funnelEventFilter: { eventName: name, funnelParameterFilterExpression: {
    funnelParameterFilter: { eventParameterName: 'facs_audience', stringFilter: { matchType: 'EXACT', value: 'external', caseSensitive: true } },
  } } };
}
