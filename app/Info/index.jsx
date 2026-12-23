import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { INFO_BOOKS } from "../../components/infoBooks";

export default function InfoTopicRedirect() {
  const { topic } = useLocalSearchParams();
  const topicId = Array.isArray(topic) ? topic[0] : topic;
  const page = INFO_BOOKS.find((book) => book.id === topicId);

  return <Redirect href={page?.route || "/(tabs)/tools"} />;
}
