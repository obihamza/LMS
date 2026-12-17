<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/** The single in-app notice. `link` is a route inside the React app. */
class PortalNotice extends Notification
{
    public function __construct(
        public string $title,
        public string $body = '',
        public ?string $link = null,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return ['title' => $this->title, 'body' => $this->body, 'link' => $this->link];
    }
}
