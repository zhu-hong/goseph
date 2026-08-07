

# goseph

> This is a desktop application that transfers data over a local area network (LAN) using a chat-like interface. It is packaged with [wails](https://wails.io), the backend service uses [gin](https://gin-gonic.com), and the frontend is built with [react](https://react.dev).

## Screenshots

![goseph preview](./shortcut.png)

## Architecture

![goseph introduce](./introduce.png)

## Features

+ LAN data sharing
+ File upload
  + Large file upload
  + Resumable uploads
  + Throttled progress tracking for chunked uploads
  + Automatic retry on failure
+ Websocket broadcasting
+ Concurrency control for async task queues
+ Drag-and-drop & paste transfer

## Lessons Learned

+ Golang
  + Using gin
  + File & directory system operations
+ React
  + Using hooks
  + Implementing animations
  + Writing TSX
+ Handling pasted/dragged files
+ Managing concurrent tasks
+ Tracking upload progress for chunked files
+ Cancelling upload tasks
