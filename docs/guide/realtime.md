# Realtime

Without a realtime client the renderer polls. Give it one to push run progress and notification changes (D82):

```ts
createXitekit({
  realtime: {
    subscribe: (channel, event, listener, onError) => {
      echo.private(channel).listen(`.${event}`, listener).error(() => onError?.())
      return () => echo.leave(channel)
    },
  },
})
```

Bulk commands with `realtime: true` listen on `xk.run.{runId}`; the notifications bell on `settings.channel`, except a run (`private-xk.run.`) or encrypted (`private-encrypted-`) channel, where it only polls. Payloads are only signals: the run's result and the inbox are always read over HTTP, and polling stays as a safety net. Channels are left when a run ends, on unmount, on a change of user and on sign-out.
