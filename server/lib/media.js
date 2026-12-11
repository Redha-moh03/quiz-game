import Media from "../models/Media.js";
import Question from "../models/Question.js";

// deletes an uploaded picture once no question uses it any more
export async function dropIfOrphan(id) {
  if (id && !(await Question.exists({ media: id }))) await Media.deleteOne({ _id: id });
}
