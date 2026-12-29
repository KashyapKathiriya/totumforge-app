import { makeDocx } from "../../core/sample-docx";

export const sampleFiles = async () => [makeDocx("order.docx", ["# Timber order", "Two oak boards and one Oak post."])];
